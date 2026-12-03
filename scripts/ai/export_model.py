"""Convierte el modelo YOLOv5 entrenado (best.pt) al modelo que usa la app.

Requisitos: pip install torch onnx onnxruntime onnxslim pillow numpy
            git clone https://github.com/ultralytics/yolov5

Uso:
  python3 scripts/ai/export_model.py --yolov5 ./yolov5 --weights best.pt \
      --calib <carpeta con ~70 fotos de terreno> --out public/models/trailscanner.onnx

Pasos:
 1. Exporta un ONNX con dos salidas: output0 (detecciones) y embedding (768 valores, capa SPPF).
 2. Cuantiza a int8 (QDQ por canal) con fotos reales de calibracion. La cabeza de deteccion y el
    embedding quedan en float32: si se cuantizan, las coordenadas de las cajas destruyen la precision.
 Resultado validado: 220 de 221 imagenes con la misma clase que el modelo original, 84 MB a 22 MB.
Despues de exportar, vuelve a correr scripts/build_assets.py para regenerar la galeria de similitud.
"""
import argparse, glob, os, sys
import numpy as np
from PIL import Image

a = argparse.ArgumentParser()
a.add_argument('--yolov5', required=True); a.add_argument('--weights', required=True)
a.add_argument('--calib', required=True); a.add_argument('--out', required=True); a.add_argument('--imgsz', type=int, default=416)
o = a.parse_args()
sys.path.insert(0, o.yolov5)
import torch, torch.nn as nn
from models.experimental import attempt_load
from models.yolo import Detect

m = attempt_load(o.weights, device='cpu', fuse=True).float().eval()
for k in m.modules():
    if isinstance(k, Detect): k.inplace = False; k.export = True; k.dynamic = False

class Dual(nn.Module):
    def __init__(s, m):
        super().__init__(); s.m = m; s.feat = None
        m.model[9].register_forward_hook(lambda mod, i, out: setattr(s, 'feat', out))
    def forward(s, x):
        y = s.m(x)[0]; f = s.feat.mean((2, 3)); return y, f / f.norm(dim=1, keepdim=True)

tmp = o.out + '.fp32.onnx'
torch.onnx.export(Dual(m), torch.zeros(1, 3, o.imgsz, o.imgsz), tmp, opset_version=13,
                  input_names=['images'], output_names=['output0', 'embedding'], dynamo=False)
os.system(f'{sys.executable} -m onnxslim {tmp} {tmp}')

import onnx
from onnxruntime.quantization import quantize_static, CalibrationDataReader, QuantFormat, QuantType
from onnxruntime.quantization.shape_inference import quant_pre_process
pre = o.out + '.pre.onnx'; quant_pre_process(tmp, pre)
S = o.imgsz
def prep(p):
    im = Image.open(p).convert('RGB'); w, h = im.size; r = min(S / w, S / h); nw, nh = round(w * r), round(h * r)
    c = Image.new('RGB', (S, S), (114, 114, 114)); c.paste(im.resize((nw, nh)), ((S - nw) // 2, (S - nh) // 2))
    return (np.asarray(c, dtype=np.float32) / 255).transpose(2, 0, 1)[None]
fotos = sorted(glob.glob(os.path.join(o.calib, '*.jp*g')))[:80]
class R(CalibrationDataReader):
    def __init__(s): s.it = iter({'images': prep(p)} for p in fotos)
    def get_next(s): return next(s.it, None)
excluir = [n.name for n in onnx.load(pre).graph.node if '/model.24/' in n.name or not n.name.startswith('/m/model.')]
quantize_static(pre, o.out, R(), quant_format=QuantFormat.QDQ, per_channel=True, activation_type=QuantType.QUInt8,
                weight_type=QuantType.QInt8, nodes_to_exclude=excluir)
os.remove(tmp); os.remove(pre)
print('listo', o.out, round(os.path.getsize(o.out) / 1e6, 1), 'MB')
