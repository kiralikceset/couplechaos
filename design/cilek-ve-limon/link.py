import fitz, json
d=fitz.open('pages.pdf')
pages=json.load(open('pages.json'))
assert len(pages)==len(d)==22, len(d)
toc=['Karşılama','Nasıl oynanır?','Ana ekran','Konu seçimi','İddia','Oda daveti','İpucu veren','İpuçlarını okuyan','Çizim ve tahmin','Canlı izleme','Diva jüri','Doğru tahmin','İddia sonucu','Yapay zekâ ile oyna','Ortak tuval','Günün kelimesi','Sıralama','Anı albümü','Başarılar','Profil','Jeton mağazası','Premium']
d.set_toc([[1,t,i+1] for i,t in enumerate(toc)])
d.set_metadata({'title':'Couple Chaos · Çilek ve Limon','subject':'Tasarım önizlemesi · 22 mobil ekran','author':'Couple Chaos'})
for name,rect,to in json.load(open('nav.json')):
 p=d[pages.index(name)]
 x,y=p.rect.width/390,p.rect.height/844
 link=fitz.Rect(*[a*(x if i%2==0 else y) for i,a in enumerate(rect)])
 if name!=to:p.insert_link({'kind':fitz.LINK_GOTO,'from':link,'page':pages.index(to),'to':fitz.Point(0,0)})
path='linked.pdf'
d.save(path,garbage=4,deflate=True)
d=fitz.open(path)
print(len(d), sum(len(p.get_links())for p in d),d[2].rect,len(d[2].get_text()))
for i,p in enumerate(d):
 for l in p.get_links():assert l['page'] in range(len(d))
