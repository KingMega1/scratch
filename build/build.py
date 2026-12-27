import json, os
from PIL import Image
A='/home/claude/scratch/build/assets/'
frames=[
 dict(id='f1',img='i-000.jpg',dur=3.8,kick='تستاهل؟ · C5 AIRCROSS ADVANCED',fig='6',figl='مساعدات ناقصة',head='الفئة الأساسية ناقصها 6 مساعدات سواقة',body='قبل ما تحجز، اعرف الناقص إيه.'),
 dict(id='f2',img='i-007.jpg',dur=3.4,kick='اللي موجود في الأساسية',fig='6',figl='إيرباج',head='بس فيها 6 إيرباج ومثبت سرعة تفاعلي',body='وفرامل طوارئ نشطة وحفظ المسار.'),
 dict(id='f3',img='i-020.jpg',dur=3.3,kick='الناقص · أمامك',fig='2/6',figl='',head='مفيش مساعد تغيير المسار ولا تمركز الحارة',body='الاتنين موجودين من ÉMERAUDE.'),
 dict(id='f4',img='i-017.jpg',dur=3.3,kick='الناقص · حواليك',fig='4/6',figl='',head='ولا كشف عمياء موسّع ولا تنبيه مرور خلفي',body='مهم وإنت راجع بالعربية لورا.'),
 dict(id='f5',img='i-001.jpg',dur=3.3,kick='الناقص · على الطريق',fig='6/6',figl='',head='ولا ضبط تلقائي للسرعة في المنحنيات',body='ولا ضبط السرعة حسب الطريق قدامك.'),
 dict(id='f6',img='i-029.jpg',dur=3.3,kick='وكمان ناقص',fig='4',figl='حاجات تانية',head='ولا بانوراما ولا شنطة كهربا بالقدم',body='ومفيش تدفئة للمقود ولا للكراسي.'),
 dict(id='f7',img='i-054.jpg',dur=3.5,kick='ÉMERAUDE',fig='6/6',figl='',head='ÉMERAUDE فيها المساعدات الستة كلهم',body='مع البانوراما والشنطة الكهربا والتدفئة.'),
 dict(id='f8',img='i-061.jpg',dur=4.4,kick='الخلاصة',fig='',figl='',head='لو بتسافر كتير ابدأ من ÉMERAUDE',body='مشاوير مدينة؟ الأساسية ممكن تكفيك.'),
]
def ground(img):
    im=Image.open(A+img).convert('RGB'); w,h=im.size
    px=im.crop((0,int(h*.9),w,h)).resize((1,1)).getpixel((0,0))
    return tuple(int(c*0.38+ (0x0B,0x16,0x20)[i]*0.62) for i,c in enumerate(px))
css="""
@font-face{font-family:'NK';src:url('assets/NotoKufiArabic-Variable.ttf');font-weight:100 900}
@font-face{font-family:'PX';src:url('assets/IBMPlexSansArabic-Medium.ttf')}
@font-face{font-family:'AR';src:url('assets/Archivo-Variable.ttf');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;position:relative;overflow:hidden;direction:rtl}
.kick{position:absolute;right:140px;left:140px;top:232px;font:900 40px 'NK';color:#fff;text-align:right;letter-spacing:0}
.kick b{font-family:'AR';font-weight:800}
.fig{position:absolute;left:70px;top:300px;color:#FFD12A;font:800 140px/1 'AR';direction:ltr;padding:18px 34px}
.fig:before,.fig:after{content:'';position:absolute;width:44px;height:44px;border:0 solid #FFD12A}
.fig:before{left:0;top:0;border-left-width:10px;border-top-width:10px}
.fig:after{right:0;bottom:0;border-right-width:10px;border-bottom-width:10px}
.figl{position:absolute;left:70px;font:900 40px 'NK';color:#fff;direction:rtl}
.photo{position:absolute;left:0;width:1080px;overflow:hidden}
.chip{position:absolute;left:70px;bottom:22px;font:500 36px 'PX';color:#fff;background:rgba(11,22,32,.72);padding:6px 20px;border-radius:6px}
.photo img{width:100%;height:100%;object-fit:cover;display:block}
.head{position:absolute;right:140px;left:70px;font:900 66px/1.28 'NK';color:#fff;text-align:right}
.body{position:absolute;right:140px;left:70px;font:500 44px/1.45 'PX';color:#fff;text-align:right;opacity:.96}
"""
meta={}
for f in frames:
    g=ground(f['img']); gc='rgb(%d,%d,%d)'%g
    im=Image.open(A+f['img']); ph=790; pos={'i-000.jpg':'40%','i-007.jpg':'50%','i-020.jpg':'50%','i-017.jpg':'48%','i-001.jpg':'50%','i-029.jpg':'25%','i-054.jpg':'27%','i-061.jpg':'45%'}[f['img']]
    top=460
    # headline/body positions below photo
    hy=top+ph+25
    kick=f['kick'].replace('C5 AIRCROSS ADVANCED','<b>C5 AIRCROSS ADVANCED</b>').replace('ÉMERAUDE','<b>ÉMERAUDE</b>') if 'ÉMERAUDE' in f['kick'] and f['kick']=='ÉMERAUDE' else f['kick'].replace('C5 AIRCROSS ADVANCED','<b>C5 AIRCROSS ADVANCED</b>')
    head=f['head'].replace('ÉMERAUDE','<span style="font-family:AR;font-weight:800">ÉMERAUDE</span>')
    body=f['body'].replace('ÉMERAUDE','<span style="font-family:AR;font-weight:800">ÉMERAUDE</span>')
    fig=f'<div class="fig" style="top:272px">{f["fig"]}</div>' if f['fig'] else ''
    figl=f'<div class="figl" style="top:{272+180}px">{f["figl"]}</div>' if f['figl'] else ''
    html=f"""<!doctype html><meta charset=utf-8><style>{css}</style><body style="background:{gc}">
<div class=kick>{kick}</div>{fig}{figl}
<div class=photo style="top:{top}px;height:{ph}px"><div class=chip>صور توضيحية</div><img src="assets/{f['img']}" style="object-position:{pos} 50%"></div>
<div class=head style="top:{hy}px">{head}</div>
<div class=body style="top:{hy+190}px">{body}</div></body>"""
    open(f'{f["id"]}.html','w').write(html); meta[f['id']]=dict(ph=ph,hy=hy,gc=gc)
# end card
html=f"""<!doctype html><meta charset=utf-8><style>{css}</style><body style="background:#0B1620">
<div style="position:absolute;left:0;right:0;top:700px;text-align:center"><img src="assets/carindexed-logo-white.png" style="width:640px"></div>
<div class=head style="left:140px;text-align:center;top:1010px;font-size:62px;right:140px">قارن الفئات على كار إندكسد</div>
<div class=body style="left:60px;text-align:center;top:1180px;direction:ltr;font-family:'AR';font-weight:700">carindexed.com</div><div class=body style="left:60px;text-align:center;top:1290px;font-size:40px">أسعار C5 AIRCROSS لسه بيتأكد منها</div><div class=body style="left:60px;text-align:center;top:1370px;font-size:40px">الصور توضيحية من كتالوج الموزع</div></body>"""
open('f9.html','w').write(html)
json.dump(meta,open('meta.json','w'))
