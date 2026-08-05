from __future__ import annotations

import html
import os
import struct
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "StepCare_Presentation_EN.pptx"
EMU_W = 12192000
EMU_H = 6858000


def esc(value: str) -> str:
    return html.escape(value, quote=True)


def emu(x: float) -> int:
    return int(x)


def jpeg_size(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    i = 2
    while i < len(data):
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        i += 2
        if marker in (0xD8, 0xD9):
            continue
        length = struct.unpack(">H", data[i : i + 2])[0]
        if marker in range(0xC0, 0xCF) and marker not in (0xC4, 0xC8, 0xCC):
            h, w = struct.unpack(">HH", data[i + 3 : i + 7])
            return w, h
        i += length
    return 900, 1600


def contain(path: Path, x: int, y: int, w: int, h: int) -> tuple[int, int, int, int]:
    iw, ih = jpeg_size(path)
    scale = min(w / iw, h / ih)
    nw, nh = int(iw * scale), int(ih * scale)
    return x + (w - nw) // 2, y + (h - nh) // 2, nw, nh


def solid_rect(shape_id: int, x: int, y: int, w: int, h: int, color: str, radius: bool = False) -> str:
    preset = "roundRect" if radius else "rect"
    return f"""
      <p:sp>
        <p:nvSpPr><p:cNvPr id="{shape_id}" name="Shape {shape_id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{w}" cy="{h}"/></a:xfrm><a:prstGeom prst="{preset}"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="{color}"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="26344D"/></a:solidFill></a:ln></p:spPr>
      </p:sp>"""


def text_box(
    shape_id: int,
    text: str,
    x: int,
    y: int,
    w: int,
    h: int,
    size: int = 2600,
    color: str = "EAF6FF",
    bold: bool = False,
    align: str = "l",
) -> str:
    b = ' b="1"' if bold else ""
    paras = "".join(
        f'<a:p><a:pPr algn="{align}"/><a:r><a:rPr lang="en-US" sz="{size}"{b}><a:solidFill><a:srgbClr val="{color}"/></a:solidFill></a:rPr><a:t>{esc(line)}</a:t></a:r></a:p>'
        for line in text.split("\n")
    )
    return f"""
      <p:sp>
        <p:nvSpPr><p:cNvPr id="{shape_id}" name="Text {shape_id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{w}" cy="{h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr>
        <p:txBody><a:bodyPr wrap="square" anchor="t"/><a:lstStyle/>{paras}</p:txBody>
      </p:sp>"""


def image_pic(pic_id: int, rel_id: str, name: str, x: int, y: int, w: int, h: int) -> str:
    return f"""
      <p:pic>
        <p:nvPicPr><p:cNvPr id="{pic_id}" name="{esc(name)}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
        <p:blipFill><a:blip r:embed="{rel_id}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
        <p:spPr><a:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{w}" cy="{h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      </p:pic>"""


def card(shape_id: int, title: str, body: str, x: int, y: int, w: int, h: int) -> str:
    return (
        solid_rect(shape_id, x, y, w, h, "101A2D", True)
        + text_box(shape_id + 1, title, x + 180000, y + 160000, w - 360000, 320000, 2200, "EAF6FF", True)
        + text_box(shape_id + 2, body, x + 180000, y + 560000, w - 360000, h - 680000, 1550, "AFC3D8")
    )


def slide_xml(title: str, section: str, footer: str, slide_no: int, body: str) -> str:
    return f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="09111F"/></a:solidFill></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{EMU_W}" cy="{EMU_H}"/><a:chOff x="0" y="0"/><a:chExt cx="{EMU_W}" cy="{EMU_H}"/></a:xfrm></p:grpSpPr>
      {text_box(2, "StepCare", 520000, 230000, 1800000, 350000, 1650, "EAF6FF", True)}
      {text_box(3, section, 9250000, 230000, 2600000, 350000, 1450, "AFC3D8", False, "r")}
      {text_box(4, title, 620000, 860000, 11000000, 760000, 3600, "EAF6FF", True)}
      {body}
      {text_box(998, footer, 620000, 6400000, 6500000, 280000, 1150, "AFC3D8")}
      {text_box(999, f"Slide {slide_no}", 10400000, 6400000, 1300000, 280000, 1150, "AFC3D8", False, "r")}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>"""


slides: list[dict] = [
    {
        "title": "StepCare\nSmarter Gait Monitoring and Rehabilitation Follow-up",
        "section": "Graduation Project Presentation",
        "footer": "React Native / Expo / Firebase",
        "body": text_box(
            10,
            "A mobile application that connects patients and doctors, analyzes smart-shoe sensor readings, and turns movement data into clear medical insights.",
            650000,
            2500000,
            9000000,
            900000,
            1900,
            "AFC3D8",
        ),
        "images": [],
    },
    {
        "title": "The Problem",
        "section": "Problem",
        "footer": "From raw readings to clinical insight",
        "body": card(10, "Limited follow-up", "Doctors usually see the patient's gait condition during appointments only, while daily changes may be missed.", 700000, 2300000, 3400000, 1800000)
        + card(20, "Raw sensor data", "FSR and IMU readings are valuable, but they need analysis before they become useful clinical information.", 4300000, 2300000, 3400000, 1800000)
        + card(30, "Delayed communication", "When risk increases, the patient needs quick alerts and direct communication with the doctor.", 7900000, 2300000, 3400000, 1800000),
        "images": [],
    },
    {
        "title": "Our Solution",
        "section": "Solution",
        "footer": "Two portals, one shared care flow",
        "body": card(20, "StepCare creates a complete digital care journey", "Patient views profile data, medical history, progress charts, alerts, and chat.\n\nDoctor monitors patients, opens details, sends alerts, and chats.\n\nFirebase manages authentication, protected storage, realtime readings, and notifications.\n\nThe interface supports Dark/Light Mode and Arabic/English switching.", 5450000, 1800000, 6100000, 3600000),
        "images": [
            ("app-examples/Patient details from patient view (2).jpeg", 650000, 1850000, 2050000, 3300000, "Light Mode"),
            ("app-examples/example of dark mode.jpeg", 3000000, 1850000, 2050000, 3300000, "Dark Mode"),
        ],
    },
    {
        "title": "System Architecture",
        "section": "Architecture",
        "footer": "Technical stack",
        "body": card(10, "Mobile App", "React Native\nExpo Router\nDark / Light Mode\nArabic / English Support", 700000, 2100000, 3400000, 2200000)
        + card(20, "Firebase Backend", "Authentication\nCloud Firestore\nRealtime Database\nCloud Functions", 4300000, 2100000, 3400000, 2200000)
        + card(30, "Care Features", "Patient Profiles\nSensor Dashboard\nChat Messages\nPush Notifications", 7900000, 2100000, 3400000, 2200000),
        "images": [],
    },
    {
        "title": "Main Flow",
        "section": "Users and Workflow",
        "footer": "Patient and doctor journey",
        "body": card(10, "Patient Portal", "Register with a Patient ID, complete medical history, follow progress, read alerts, and chat with the doctor.", 650000, 1900000, 2400000, 1500000)
        + card(20, "Doctor Dashboard", "Register with a Doctor ID, monitor assigned patients, review risk indicators, send alerts, and manage conversations.", 3150000, 1900000, 2400000, 1500000),
        "images": [
            ("app-examples/Login page.jpeg", 6100000, 1700000, 1650000, 3600000, "Login"),
            ("app-examples/Register page.jpeg", 7950000, 1700000, 1650000, 3600000, "Register"),
            ("app-examples/Example of arabic mode.jpeg", 9800000, 1700000, 1650000, 3600000, "Arabic Mode"),
        ],
    },
    {
        "title": "Patient Experience",
        "section": "Patient Features",
        "footer": "Patient empowerment",
        "body": card(10, "What the patient can do", "Edit profile and medical history information.\n\nView gait progress, stability score, and doctor alerts.\n\nUse chat for quick follow-up instead of waiting for appointments.", 650000, 1950000, 3800000, 3100000),
        "images": [
            ("app-examples/Patient details from patient view (1).jpeg", 5050000, 1700000, 1800000, 3600000, "Progress"),
            ("app-examples/Edit profile information from patient view.jpeg", 7050000, 1700000, 1800000, 3600000, "Profile"),
            ("app-examples/Edit medical history information from patient view.jpeg", 9050000, 1700000, 1800000, 3600000, "Medical History"),
        ],
    },
    {
        "title": "Doctor Experience",
        "section": "Doctor Features",
        "footer": "Doctor decision support",
        "body": card(10, "Doctor dashboard", "View assigned cases.\n\nClassify each case as Stable, Watch, or Critical.\n\nReview gait indicators and send patient instructions.", 650000, 1950000, 3800000, 3100000),
        "images": [
            ("app-examples/Doctor home (1).jpeg", 5050000, 1700000, 1800000, 3600000, "Home"),
            ("app-examples/Patient details from doctor view (1).jpeg", 7050000, 1700000, 1800000, 3600000, "Details"),
            ("app-examples/Doctor can send alert or instructions for patient.jpeg", 9050000, 1700000, 1800000, 3600000, "Alert"),
        ],
    },
    {
        "title": "Gait Analysis and Follow-up",
        "section": "Analysis and Communication",
        "footer": "Sensor analytics and communication",
        "body": card(10, "Generated indicators", "Stability Score and abnormal signal percentage.\n\nImprovement percentage across time.\n\nSeparate comparison for left and right legs.", 650000, 1900000, 2400000, 2600000)
        + card(20, "Communication", "Doctor alerts with instructions.\n\nChat keeps the patient connected to care.\n\nRealtime data supports faster decisions.", 3150000, 1900000, 2400000, 2600000),
        "images": [
            ("app-examples/Change between left and right legs data.jpeg", 6100000, 1700000, 1650000, 3600000, "Leg Compare"),
            ("app-examples/Patient details from doctor view (2).jpeg", 7950000, 1700000, 1650000, 3600000, "Charts"),
            ("app-examples/chat.jpeg", 9800000, 1700000, 1650000, 3600000, "Chat"),
        ],
    },
    {
        "title": "Project Impact",
        "section": "Impact and Next Steps",
        "footer": "Questions?",
        "body": card(10, "Patients", "Clear progress, organized medical data, alerts, and direct communication.", 700000, 2250000, 3400000, 1600000)
        + card(20, "Doctors", "Faster review of high-risk cases with continuous gait indicators.", 4300000, 2250000, 3400000, 1600000)
        + card(30, "Next Work", "Stronger security rules, smart threshold alerts, PDF reports, and real hardware integration.", 7900000, 2250000, 3400000, 1600000)
        + text_box(40, "StepCare turns movement data into a practical follow-up workflow for smarter rehabilitation care.", 900000, 4600000, 10200000, 700000, 1900, "AFC3D8"),
        "images": [],
    },
]


def rels_xml(items: list[tuple[str, str, str]]) -> str:
    body = "".join(
        f'<Relationship Id="{rid}" Type="{rtype}" Target="{target}"/>'
        for rid, rtype, target in items
    )
    return f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">{body}</Relationships>'


def write_pptx() -> None:
    if OUT.exists():
        OUT.unlink()

    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(
            "[Content_Types].xml",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
"""
            + "".join(
                f'  <Override PartName="/ppt/slides/slide{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>\n'
                for i in range(1, len(slides) + 1)
            )
            + "</Types>",
        )
        z.writestr(
            "_rels/.rels",
            rels_xml(
                [
                    ("rId1", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument", "ppt/presentation.xml"),
                    ("rId2", "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties", "docProps/core.xml"),
                    ("rId3", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties", "docProps/app.xml"),
                ]
            ),
        )
        z.writestr(
            "docProps/core.xml",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>StepCare Presentation EN</dc:title><dc:creator>Codex</dc:creator></cp:coreProperties>""",
        )
        z.writestr(
            "docProps/app.xml",
            f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Codex</Application><Slides>{len(slides)}</Slides></Properties>""",
        )

        pres_rels = []
        sld_ids = []
        image_counter = 1
        for i, slide in enumerate(slides, 1):
            pres_rels.append((f"rId{i}", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide", f"slides/slide{i}.xml"))
            sld_ids.append(f'<p:sldId id="{255 + i}" r:id="rId{i}"/>')

            rels = []
            body = slide["body"]
            for j, (img_rel_path, x, y, w, h, label) in enumerate(slide["images"], 1):
                source = ROOT / img_rel_path
                media_name = f"image{image_counter}.jpeg"
                image_counter += 1
                z.write(source, f"ppt/media/{media_name}")
                rid = f"rId{j + 1}"
                rels.append((rid, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image", f"../media/{media_name}"))
                ix, iy, iw, ih = contain(source, x, y, w, h)
                body += solid_rect(100 + j * 10, x, y, w, h, "101A2D", True)
                body += image_pic(101 + j * 10, rid, label, ix, iy, iw, ih)
                body += text_box(102 + j * 10, label, x, y + h + 80000, w, 220000, 1150, "AFC3D8", True, "ctr")

            z.writestr(f"ppt/slides/slide{i}.xml", slide_xml(slide["title"], slide["section"], slide["footer"], i, body))
            z.writestr(
                f"ppt/slides/_rels/slide{i}.xml.rels",
                rels_xml(
                    [
                        ("rId1", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout", "../slideLayouts/slideLayout1.xml"),
                    ]
                    + rels
                ),
            )

        z.writestr(
            "ppt/presentation.xml",
            f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId{len(slides) + 1}"/></p:sldMasterIdLst>
  <p:sldIdLst>{''.join(sld_ids)}</p:sldIdLst>
  <p:sldSz cx="{EMU_W}" cy="{EMU_H}" type="wide"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>""",
        )
        z.writestr(
            "ppt/_rels/presentation.xml.rels",
            rels_xml(
                pres_rels
                + [
                    (f"rId{len(slides) + 1}", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster", "slideMasters/slideMaster1.xml"),
                    (f"rId{len(slides) + 2}", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme", "theme/theme1.xml"),
                ]
            ),
        )
        z.writestr(
            "ppt/slideMasters/slideMaster1.xml",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="6858000"/><a:chOff x="0" y="0"/><a:chExt cx="12192000" cy="6858000"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>""",
        )
        z.writestr(
            "ppt/slideMasters/_rels/slideMaster1.xml.rels",
            rels_xml(
                [
                    ("rId1", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout", "../slideLayouts/slideLayout1.xml"),
                    ("rId2", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme", "../theme/theme1.xml"),
                ]
            ),
        )
        z.writestr(
            "ppt/slideLayouts/slideLayout1.xml",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="6858000"/><a:chOff x="0" y="0"/><a:chExt cx="12192000" cy="6858000"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>""",
        )
        z.writestr(
            "ppt/slideLayouts/_rels/slideLayout1.xml.rels",
            rels_xml(
                [
                    ("rId1", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster", "../slideMasters/slideMaster1.xml"),
                ]
            ),
        )
        z.writestr(
            "ppt/theme/theme1.xml",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="StepCare"><a:themeElements><a:clrScheme name="StepCare"><a:dk1><a:srgbClr val="09111F"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="101A2D"/></a:dk2><a:lt2><a:srgbClr val="EAF6FF"/></a:lt2><a:accent1><a:srgbClr val="67E8F9"/></a:accent1><a:accent2><a:srgbClr val="22C55E"/></a:accent2><a:accent3><a:srgbClr val="AFC3D8"/></a:accent3><a:accent4><a:srgbClr val="26344D"/></a:accent4><a:accent5><a:srgbClr val="38BDF8"/></a:accent5><a:accent6><a:srgbClr val="EAF6FF"/></a:accent6><a:hlink><a:srgbClr val="67E8F9"/></a:hlink><a:folHlink><a:srgbClr val="AFC3D8"/></a:folHlink></a:clrScheme><a:fontScheme name="StepCare"><a:majorFont><a:latin typeface="Arial"/></a:majorFont><a:minorFont><a:latin typeface="Arial"/></a:minorFont></a:fontScheme><a:fmtScheme name="StepCare"><a:fillStyleLst><a:solidFill><a:schemeClr val="accent1"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="accent1"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="dk1"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>""",
        )


if __name__ == "__main__":
    write_pptx()
    print(OUT)
