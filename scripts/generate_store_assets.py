from PIL import Image, ImageDraw, ImageFont, ImageFilter
from pathlib import Path
import textwrap

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "store-assets"
ICONS = ROOT / "icons"
ASSETS.mkdir(exist_ok=True)
REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

C = {
    "bg": (244, 246, 251),
    "surface": (255, 255, 255),
    "surface_muted": (248, 249, 253),
    "text": (23, 32, 51),
    "muted": (102, 112, 133),
    "border": (223, 228, 238),
    "primary": (63, 91, 246),
    "primary_soft": (238, 241, 255),
    "success": (8, 122, 85),
    "success_bg": (234, 248, 242),
}

def font(size, bold=False):
    return ImageFont.truetype(BOLD if bold else REG, size)

def rr(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)

def text(draw, xy, value, size, color=None, bold=False, anchor=None):
    draw.text(xy, value, font=font(size, bold), fill=color or C["text"], anchor=anchor)

def multiline(draw, xy, value, size, width_chars, color=None, bold=False, spacing=5):
    wrapped = "\n".join(textwrap.wrap(value, width=width_chars))
    draw.multiline_text(xy, wrapped, font=font(size, bold), fill=color or C["text"], spacing=spacing)
    return wrapped

def button(draw, box, label, primary=False):
    fill = C["primary"] if primary else C["surface"]
    outline = C["primary"] if primary else C["border"]
    color = (255,255,255) if primary else C["text"]
    rr(draw, box, 10, fill, outline, 1)
    x=(box[0]+box[2])//2; y=(box[1]+box[3])//2
    text(draw, (x,y), label, 16, color, True, "mm")

def card_with_shadow(base, box, radius=18):
    shadow = Image.new("RGBA", base.size, (0,0,0,0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle([box[0]+2,box[1]+8,box[2]+2,box[3]+14], radius=radius, fill=(20,30,50,35))
    shadow = shadow.filter(ImageFilter.GaussianBlur(14))
    base.alpha_composite(shadow)
    d = ImageDraw.Draw(base)
    rr(d, box, radius, C["surface"], C["border"], 1)
    return d

def draw_rescue():
    img = Image.new("RGBA", (1280,800), C["bg"]+(255,))
    d = ImageDraw.Draw(img)
    d.ellipse((-180,-230,520,470), fill=(225,230,255,255))
    icon=Image.open(ICONS/"icon48.png").convert("RGBA").resize((36,36))
    img.alpha_composite(icon,(88,32))
    text(d,(136,49),"PageRescue",19,C["text"],True,"lm")
    text(d,(1162,49),"Copy original URL",14,C["muted"],False,"rm")

    hero=(82,86,1198,397)
    d=card_with_shadow(img,hero)
    # broken page emblem
    rr(d,(596,111,684,185),22,C["primary_soft"])
    rr(d,(619,133,661,170),7,None,C["primary"],5)
    d.polygon([(637,123),(649,123),(642,143),(653,143),(635,174),(639,151),(628,151)],fill=C["primary"])
    text(d,(640,205),"DEAD PAGE DETECTED",13,C["primary"],True,"mm")
    text(d,(640,244),"This page could not be loaded",38,C["text"],True,"mm")
    text(d,(640,280),"404 — Page not found",18,C["muted"],False,"mm")
    rr(d,(262,303,1018,354),12,C["surface_muted"],C["border"],1)
    text(d,(282,319),"docs.example.com",16,C["text"],True)
    text(d,(282,339),"https://docs.example.com/guides/legacy-installation",12,C["muted"])
    button(d,(286,364,574,410),"Try the original page again",True)
    button(d,(590,364,712,410),"Go back")
    button(d,(726,364,994,410),"Open website home")

    left=(82,430,630,748); right=(650,430,1198,748)
    d=card_with_shadow(img,left); d2=card_with_shadow(img,right)
    text(d,(108,460),"BEST RECOVERY OPTION",12,C["primary"],True)
    text(d,(108,493),"Find an archived copy",23,C["text"],True)
    rr(d,(474,454,602,480),13,C["surface_muted"],C["border"],1)
    text(d,(538,467),"Internet Archive",11,C["muted"],True,"mm")
    multiline(d,(108,530),"The URL is sent to the Internet Archive only after you press the button below.",14,58,C["muted"])
    rr(d,(108,584,604,724),12,C["success_bg"],(198,232,220),1)
    text(d,(128,607),"Archived copy found",17,C["success"],True)
    text(d,(128,633),"Captured May 18, 2023, 11:42 AM UTC",13,C["muted"])
    button(d,(128,656,584,692),"Open archived copy",True)
    button(d,(128,698,584,732),"Browse all captures")

    text(d2,(676,460),"FIND A REPLACEMENT",12,C["primary"],True)
    text(d2,(676,493),"Search for the moved page",23,C["text"],True)
    rr(d2,(1094,454,1170,480),13,C["surface_muted"],C["border"],1)
    text(d2,(1132,467),"Google",11,C["muted"],True,"mm")
    multiline(d2,(676,530),"Searches open only when selected. PageRescue does not send them automatically.",14,60,C["muted"])
    items=[("Search by page name","legacy installation"),("Search only this website","Useful when the page moved."),("Search the exact old URL","Find mirrors and citations.")]
    y=584
    for a,b in items:
        rr(d2,(676,y,1172,y+50),10,C["surface_muted"],C["border"],1)
        text(d2,(690,y+11),a,14,C["text"],True)
        text(d2,(690,y+31),b,11,C["muted"])
        y+=59
    img.convert("RGB").save(ASSETS/"screenshot-rescue-1280x800.png",quality=95)

def draw_settings():
    img=Image.new("RGBA",(1280,800),C["bg"]+(255,)); d=ImageDraw.Draw(img)
    d.ellipse((-170,-260,500,410),fill=(225,230,255,255))
    icon=Image.open(ICONS/"icon128.png").convert("RGBA").resize((66,66)); img.alpha_composite(icon,(84,36))
    text(d,(166,44),"PAGERESCUE",12,C["primary"],True)
    text(d,(166,68),"Settings",34,C["text"],True)
    text(d,(166,99),"Control which failures open the recovery page and what is stored locally.",14,C["muted"])
    rr(d,(1084,52,1186,80),14,C["surface"],C["border"],1); text(d,(1135,66),"Version 1.0.0",11,C["muted"],False,"mm")

    left=(82,136,790,728); right1=(812,136,1198,394); right2=(812,414,1198,668)
    d=card_with_shadow(img,left); d1=card_with_shadow(img,right1); d2=card_with_shadow(img,right2)
    text(d,(110,169),"Automatic recovery",24,C["text"],True)
    text(d,(110,197),"PageRescue observes only top-level webpage navigations.",13,C["muted"])
    rr(d,(110,225,762,300),12,(246,247,255), (198,207,255),1)
    text(d,(130,246),"Enable automatic rescue",16,C["text"],True)
    text(d,(130,270),"Redirect failed pages to PageRescue.",12,C["muted"])
    # checkbox
    rr(d,(714,244,738,268),5,C["primary"],C["primary"],1); text(d,(726,256),"✓",16,(255,255,255),True,"mm")
    settings=[("Network failures","DNS errors, refused connections, timeouts, and certificate errors.",True),("Missing or removed pages","HTTP 404 and 410 responses.",True),("Legally unavailable pages","HTTP 451 responses.",True),("Server errors","HTTP 500–599 responses. Disabled by default.",False),("Ignore local and private addresses","Prevents interruptions on routers and intranet services.",True)]
    y=324
    for title,desc,checked in settings:
        d.line((110,y,762,y),fill=C["border"],width=1)
        text(d,(110,y+18),title,15,C["text"],True)
        text(d,(110,y+43),desc,11,C["muted"])
        rr(d,(714,y+22,736,y+44),5,C["primary"] if checked else C["surface"],C["primary"] if checked else C["border"],1)
        if checked: text(d,(725,y+33),"✓",14,(255,255,255),True,"mm")
        y+=78

    text(d1,(840,169),"Excluded websites",21,C["text"],True)
    text(d1,(840,197),"Do not automatically activate on these domains.",12,C["muted"])
    text(d1,(840,232),"One domain per line",13,C["text"],True)
    rr(d1,(840,258,1170,362),10,C["surface_muted"],C["border"],1)
    text(d1,(855,278),"example.com",13,C["muted"])
    text(d1,(855,304),"internal.company",13,C["muted"])

    text(d2,(840,447),"Search and local storage",21,C["text"],True)
    text(d2,(840,475),"External requests require a click.",12,C["muted"])
    text(d2,(840,510),"Preferred search engine",13,C["text"],True)
    rr(d2,(840,536,1170,577),10,C["surface_muted"],C["border"],1)
    text(d2,(855,557),"Google",13,C["text"],False,"lm")
    d2.polygon([(1142,552),(1152,552),(1147,559)],fill=C["muted"])
    d2.line((840,595,1170,595),fill=C["border"],width=1)
    text(d2,(840,614),"Keep a local rescue history",14,C["text"],True)
    text(d2,(840,638),"Disabled by default.",11,C["muted"])
    rr(d2,(1147,610,1169,632),5,C["surface"],C["border"],1)

    rr(d,(82,746,1198,792),14,(255,255,255),C["border"],1)
    text(d,(982,769),"Settings saved.",12,C["success"],False,"rm")
    button(d,(1004,752,1180,786),"Save settings",True)
    img.convert("RGB").save(ASSETS/"screenshot-settings-1280x800.png",quality=95)

def draw_promo(size, filename):
    w,h=size
    img=Image.new("RGBA",(w,h),(37,45,87,255)); d=ImageDraw.Draw(img)
    d.ellipse((-w*.15,-h*.3,w*.65,h*.9),fill=(63,91,246,255))
    d.ellipse((w*.55,-h*.2,w*1.12,h*.65),fill=(91,112,252,150))
    icon_size=min(h*0.44,w*0.24)
    icon=Image.open(ICONS/"icon128.png").convert("RGBA").resize((int(icon_size),int(icon_size)))
    img.alpha_composite(icon,(int(w*.09),int(h*.25)))
    tx=int(w*.09+icon_size+w*.05)
    text(d,(tx,int(h*.34)),"PageRescue",max(22,int(h*.12)),(255,255,255),True)
    text(d,(tx,int(h*.53)),"Turn dead links into recovery paths.",max(12,int(h*.045)),(226,231,255))
    pill_right = w - int(w*.05)
    rr(d,(tx,int(h*.64),pill_right,int(h*.79)),12,(226,231,255,255),(255,255,255,180),1)
    text(d,((tx+pill_right)//2,int(h*.715)),"Archives  •  Search  •  Repair",max(9,int(h*.032)),(37,45,87),True,"mm")
    img.convert("RGB").save(ASSETS/filename,quality=95)

if __name__ == "__main__":
    draw_rescue(); draw_settings()
    draw_promo((440,280),"promo-small-440x280.png")
    draw_promo((1400,560),"promo-marquee-1400x560.png")
    print("Store assets generated.")
