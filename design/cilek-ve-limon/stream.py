import fitz
d=fitz.open('linked.pdf')
changed=0
for x in range(1,d.xref_length()):
 if not d.xref_is_image(x):continue
 if d.xref_get_key(x,"ColorSpace")[1]!='/DeviceRGB':continue
 px=fitz.Pixmap(d,x)
 if px.n!=3 or px.width*px.height<15000:continue
 data=px.tobytes("jpeg",jpg_quality=95)
 if len(data)<len(d.xref_stream_raw(x)):
  d.update_stream(x,data,compress=0)
  d.xref_set_key(x,"Filter","/DCTDecode")
  changed+=1
from pathlib import Path
out=Path('out/CoupleChaos-Ekranlar.pdf')
out.parent.mkdir(exist_ok=True)
d.save(out,garbage=3,deflate=True)
test=fitz.open(out)
assert len(test)==22 and len(test.get_toc())==22 and sum(len(page.get_links()) for page in test)==73
print(changed,len(test),sum(len(page.get_links()) for page in test),len(test.get_toc()))
for i,p in enumerate(test):
 assert p.get_text()==d[i].get_text()
