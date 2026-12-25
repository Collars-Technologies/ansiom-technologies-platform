"""Writes V5__public_content.sql: texts for landing pages, city pages, articles and catalogue intros.

Only facts from the machine catalogue and general trade knowledge are used. Prices, customers,
certificates and performance figures are left out until the company confirms them.
Run: python docs/seed/generate_content.py
"""

import html
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "backend/src/main/resources/db/migration/V5__public_content.sql"
sql = ["-- Written by docs/seed/generate_content.py. Change the texts there or in the admin panel, not here."]


def q(value):
    return "null" if value is None else "'" + value.replace("'", "''") + "'"


def body(text):
    """Small markup: '## ' heading, '- ' list item, '> ' note, [text](link), blank line between blocks."""
    out = []
    for part in re.split(r"\n\s*\n", text.strip()):
        lines = [html.escape(line.strip(), quote=False) for line in part.splitlines()]
        lines = [re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', line) for line in lines]
        if lines[0].startswith("## "):
            out.append(f"<h2>{lines[0][3:]}</h2>")
        elif all(line.startswith("- ") for line in lines):
            out.append("<ul>" + "".join(f"<li>{line[2:]}</li>" for line in lines) + "</ul>")
        elif lines[0].startswith("&gt; "):
            out.append(f"<blockquote>{' '.join(lines)[5:]}</blockquote>")
        else:
            out.append(f"<p>{' '.join(lines)}</p>")
    return "".join(out)


def check(slug, title, description):
    assert len(title) <= 59, (slug, len(title))
    assert len(description) <= 154, (slug, len(description))


# --- Intros of divisions and categories -------------------------------------------------------------
DIVISIONS = {
    "stone-cnc": (
        "CNC machines for granite, marble and sandstone: engraving routers, saw-blade cutters, pillar lathes, a 5-axis bridge saw, a diamond wire saw and sculpture machines.",
        "ग्रेनाइट, मार्बल और सैंडस्टोन के लिए CNC मशीनें: एनग्रेविंग राउटर, ब्लेड कटिंग मशीन, पिलर लेथ, 5-एक्सिस ब्रिज सॉ, डायमंड वायर सॉ और मूर्ति नक्काशी मशीनें।"),
    "wood-cnc": (
        "CNC routers for doors, furniture and panels. The range is not listed yet. Tell us your sheet size and the work you do, and we will tell you what we can supply.",
        "दरवाज़े, फ़र्नीचर और पैनल के लिए CNC राउटर। यह रेंज अभी सूची में नहीं है। अपनी शीट का साइज़ और काम बताएँ, हम बताएँगे कि क्या उपलब्ध है।"),
    "fiber-laser": (
        "Fiber laser cutting for stainless steel, carbon steel, aluminium and copper sheet, on a 1530 × 3050 mm working area.",
        "स्टेनलेस स्टील, कार्बन स्टील, एल्युमिनियम और कॉपर शीट की फाइबर लेज़र कटिंग, 1530 × 3050 mm के वर्किंग एरिया पर।"),
}
CATEGORIES = {
    "engraving": ("Routers for lettering, relief and panel work on stone slabs, with one or two 7.5 kW water-cooled spindles.",
                  "पत्थर की स्लैब पर अक्षर, रिलीफ़ और पैनल के काम के लिए राउटर, एक या दो 7.5 kW वाटर-कूल्ड स्पिंडल के साथ।"),
    "cutting": ("Twin-blade machines that size slabs. Choose fixed blades for straight cuts or 360° rotating blades for angles.",
                "स्लैब काटने की दो ब्लेड वाली मशीनें। सीधी कटिंग के लिए फ़िक्स्ड ब्लेड या कोण के लिए 360° घूमने वाले ब्लेड चुनें।"),
    "multipurpose": ("Machines that combine spindles with saw blades, rotary axes or a tilting head, so one machine covers several jobs.",
                     "स्पिंडल के साथ ब्लेड, रोटरी एक्सिस या टिल्टिंग हेड वाली मशीनें, ताकि एक ही मशीन से कई काम हो सकें।"),
    "lathes": ("Lathes for pillars and balusters that turn one, two or four pieces at a time.",
               "पिलर और बलस्टर के लिए लेथ, जो एक साथ एक, दो या चार पीस बनाती हैं।"),
    "sculpture": ("Machines with four to seven axes for statues, figures and deep relief. Each one is configured for your block size.",
                  "मूर्ति, आकृति और गहरी नक्काशी के लिए चार से सात एक्सिस वाली मशीनें। हर मशीन आपके ब्लॉक के साइज़ के अनुसार बनती है।"),
}
for table, key, texts in (("division", "divisions", DIVISIONS), ("category", "categories", CATEGORIES)):
    for slug, pair in texts.items():
        for locale, text in zip(("en", "hi"), pair):
            sql.append(f"update {table}_translations set body = {q(text)} where locale = '{locale}' and body is null "
                       f"and {table}_id = (select id from {key} where slug = {q(slug)});")


# --- Landing and city pages -------------------------------------------------------------------------
def page(slug, title, description, intro, text, machines, faqs=(), indexable=True):
    check(slug, title, description)
    ref = f"(select id from landing_pages where slug = {q(slug)})"
    sql.append(f"update landing_page_translations set intro = {q(intro)}, body_html = {q(body(text))}, seo_title = {q(title)}, "
               f"seo_description = {q(description)}, is_complete = true where locale = 'en' and page_id = {ref};")
    sql.append(f"update landing_pages set status = 'PUBLISHED', is_indexable = {str(indexable).lower()}, updated_at = now() where slug = {q(slug)};")
    for i, machine in enumerate(machines):
        sql.append(f"insert into landing_page_machines (page_id, sort_order, machine_id) select {ref}, {i}, id from machines where slug = {q(machine)};")
    for i, (question, answer) in enumerate(faqs):
        sql.append("insert into faqs (landing_page_id, question_en, answer_en, sort_order, status) "
                   f"values ({ref}, {q(question)}, {q(answer)}, {i}, 'PUBLISHED');")


page("stone-cnc-machine-price-in-india", "Stone CNC Machine Price in India | AT CNC",
     "What decides the price of a stone CNC machine in India: size, spindles, axes, saw blades and delivery. Ask for a written quote from Jodhpur.",
     "We do not print one price, because two machines with the same name can be very different. This page shows what changes the cost, so you can compare quotes properly.",
     """
## What changes the price

- Working size. Our common sizes run from 2000 × 3000 mm to 2450 × 4600 mm. A larger bed needs a heavier frame and longer rails.
- Number of heads. A second 7.5 kW spindle adds a motor, drive and cooling, and lets you carve two pieces at once.
- Axes. Three axes are enough for flat engraving. Pillars need a rotary axis, and angled work needs a tilting head.
- Saw blades. A blade on the same machine saves a separate cutter, but adds motor power and a water tank.
- Controller. Simple 3-axis control costs less than a controller for tilting or rotary work.

## Costs people forget

A machine price alone is not the cost of starting production. Ask every supplier about these points:

- Transport, unloading and any crane you need
- Foundation, three-phase power, water supply and drainage
- The first set of tools and blades
- Software, and training for your operator
- Who pays for travel when service is needed

## How to compare two quotes

Put the working size, spindle power, rail size, controller model and included accessories side by side. If a quote leaves one of these out, ask for it in writing before you decide.

## How to get our price

Send us your stone, the largest piece you work on and what you make. A photo on WhatsApp helps. We reply with a suitable machine and a written quote.
     """,
     ["single-head-stone-engraving-cnc", "double-head-stone-engraving-cnc", "4-axis-single-head-multipurpose-stone-cnc"],
     [("Why is there no price on the website?", "The size, number of heads, axes and delivery place all change the price. A single figure would be wrong for most buyers, so we quote for your job."),
      ("What do you need from me to quote?", "Your stone, the largest piece you work on, what you make and your city. Your name and phone number are enough to start."),
      ("Can I choose a custom size?", "Yes. The sizes on the machine pages are common options, and we can quote a custom working size.")])

page("temple-carving-cnc-machine", "Temple Carving CNC Machine | AT CNC",
     "CNC machines for temple work in marble and sandstone: jali, murti, pillars and relief panels. See which machine suits which part.",
     "A temple has flat panels, round pillars and full figures. Each needs a different kind of machine. Use this guide to match the part to the machine.",
     """
## Relief panels and borders

Flat panels, borders and lettering are three-axis work. A [single head engraving machine](/machines/stone-cnc/single-head-stone-engraving-cnc) handles one panel at a time. If you repeat the same border many times, a [double head machine](/machines/stone-cnc/double-head-stone-engraving-cnc) carves two together.

## Jali screens

A jali is cut through the slab, so plan how the small waste pieces and the finished screen are held. Leave enough material between openings for your stone. Sandstone and marble break differently, so try a small sample first.

## Pillars

Pillars turn while they are cut. For plain and repeated profiles, use a [pillar lathe](/machines/stone-cnc/category/lathes). For carved bands and figures on the pillar, choose a machine with both a rotary axis and an engraving spindle.

## Murti and full figures

Figures have undercuts behind arms, ears and folds. A three-axis tool cannot reach them. Machines with [five or more axes](/machines/stone-cnc/category/sculpture) turn the tool towards the surface. Hand finishing is still normal for faces and fine detail.

## Files you need

Relief work needs a 3D model or a height map. Figures need a full 3D model, made by a designer or from a scan of a clay or stone original.
     """,
     ["double-head-stone-engraving-cnc", "single-pillar-multifunction-cnc-lathe", "5-axis-sculpture-making-cnc", "5-6-axis-sculpture-carving-cnc"],
     [("Can one machine do a whole temple?", "Not well. Panels, pillars and figures need different movement. Many workshops start with the part they sell most and add machines later."),
      ("Does a CNC machine replace hand carving?", "No. It removes most of the stone and repeats patterns accurately. Faces and fine detail are usually finished by hand."),
      ("Which stones can be carved?", "Marble, sandstone and granite. Granite is harder, so it needs slower passes and suitable diamond tools.")])

page("pillar-carving-cnc-lathe", "Pillar Carving CNC Lathe Machine | AT CNC",
     "Stone pillar and baluster lathes for one, two or four pieces at a time. Compare pillar diameter, length and engraving options.",
     "Choose a stone lathe by three things: how many pillars you need, how thick they are, and whether they carry carving.",
     """
## One pillar with detail

The [single-pillar multi-function lathe](/machines/stone-cnc/single-pillar-multifunction-cnc-lathe) suits thick or decorated columns. It typically takes 400 to 800 mm diameter and lengths of 1500 to 3000 mm, with a blade for shaping and a spindle for engraving.

## Two pillars, plain profiles

The [dual-pillar basic lathe](/machines/stone-cnc/dual-pillar-basic-cnc-lathe) shapes two matching pillars in one run, typically 300 to 600 mm each. It has a shared blade and no engraving spindle, so it fits standard profiles.

## Two pillars with carving

The [dual-pillar dual-function lathe](/machines/stone-cnc/dual-pillar-dual-function-cnc-lathe) has two blades and two engraving spindles. Use it for matching pairs, such as entrance columns.

## Four at a time

The [quad-pillar lathe](/machines/stone-cnc/quad-pillar-cnc-lathe) is for balusters and slim pillars in quantity, typically 200 to 500 mm each.

## Before you order

- Measure your thickest and longest blank, not the finished pillar
- Check how you will lift the blank onto the machine
- Count how many pieces of one profile you make in a month
- Decide whether you need flutes, spirals or carved bands
     """,
     ["single-pillar-multifunction-cnc-lathe", "dual-pillar-basic-cnc-lathe", "dual-pillar-dual-function-cnc-lathe", "quad-pillar-cnc-lathe"],
     [("What is the largest pillar diameter?", "Our single-pillar lathe typically takes 400 to 800 mm. Tell us your size and we will confirm it for your machine."),
      ("Can a lathe engrave the pillar too?", "Only if it has an engraving spindle. The single-pillar multi-function and the dual-function models do. The basic model only shapes."),
      ("Can I make balusters on it?", "Yes. For large numbers of balusters the four-position lathe is the better fit.")])

page("stone-bridge-saw-machine", "Stone Bridge Saw Machine in India | AT CNC",
     "How to choose a stone bridge saw: table size, blade diameter, motor power and 5-axis cuts for countertops, mitres and sink cutouts.",
     "A bridge saw turns slabs into countertops, steps and cladding. The right one depends on your slab size, your thickness and how many angled cuts you make.",
     """
## Table and slab size

The table must hold your largest slab with room to work. Our [5-axis bridge saw](/machines/stone-cnc/5-axis-stone-bridge-saw) has a table of 3200 × 2000 mm.

## Blade diameter and thickness

A bigger blade cuts thicker stone. Only part of the blade goes below the arbor, so the usable depth is much less than half the diameter. Our saw takes blades from 360 to 700 mm. Tell us your thickest slab and we will confirm the blade.

## Motor power

Hard granite and deep cuts need more power, or slower feed. Our 5-axis saw has a 15 kW main motor and a separate 7.5 kW electric spindle for edges and cutouts.

## Do you need five axes?

- Mostly straight cuts and tiles: a [fixed twin-blade machine](/machines/stone-cnc/dual-fixed-saw-blade-stone-cutting-cnc) may be enough
- Mitred edges and bevels: the blade has to tilt
- Curves, sink cutouts and several angles in one setup: five axes save handling

## Ask for a test cut

Send your own stone. Look at chipping on the lower edge, the accuracy across the slab and the surface of a mitre.
     """,
     ["5-axis-stone-bridge-saw", "dual-rotating-saw-blade-stone-cutting-cnc", "dual-fixed-saw-blade-stone-cutting-cnc"],
     [("What is the difference between a bridge saw and a wire saw?", "A bridge saw cuts slabs with a disc. A diamond wire saw cuts large blocks and shapes with a moving wire."),
      ("Can a bridge saw make sink cutouts?", "Ours can. It has a separate 7.5 kW spindle for cutouts and edges."),
      ("Which files does it read?", "It imports CAD, CAM, DXF and G-code files.")])

page("fiber-laser-cutting-machine", "Fiber Laser Cutting Machine in India | AT Laser",
     "Choose a fiber laser by sheet size, metal thickness and power, from 1.5 to 12 kW. See the ATL 3015 and ask for a sample cut.",
     "Three questions decide the machine: which metal you cut, how thick it is and what sheet size you buy.",
     """
## Start with your sheet

Our [ATL 3015](/machines/fiber-laser/atl-3015-fiber-laser-cutting-machine) has a working area of 1530 × 3050 mm, which suits the common 5 × 10 foot sheet.

## Then choose the power

The ATL 3015 comes with 3 kW as standard and can be ordered with 1.5, 2, 6 or 12 kW. More power cuts thicker metal and speeds up medium thickness. On thin sheet the difference is smaller. Choose for the thickness you cut every day, not for the one thick job a year.

## Gas makes a difference

- Oxygen is common for thicker carbon steel
- Nitrogen leaves a clean, bright edge on stainless steel
- Compressed air is cheap to run and suits many thin parts

## What your workshop needs

- A 380 V three-phase supply
- An air or gas supply for cutting
- Fume extraction
- A dust-controlled room between 0 and 45 °C
- Safety glasses and training for laser work

## Ask for a sample

Send us a drawing and your material. Check the edge, the burr and the size of small holes before you decide.
     """,
     ["atl-3015-fiber-laser-cutting-machine"],
     [("Can a fiber laser cut wood or acrylic?", "No. Fiber lasers are for metal. Our ATL 3015 cuts stainless steel, carbon steel, aluminium, copper and alloys."),
      ("Which power should I buy?", "Choose for the thickness you cut most days. Send us your materials and thicknesses and we will suggest a power."),
      ("How long is delivery?", "The ATL 3015 is listed at 25 to 30 working days, depending on the season.")])

page("cnc-machine-in-jodhpur", "CNC Machines in Jodhpur | AT CNC",
     "Stone CNC and fiber laser machines from Ansiom Technologies in Basni, Jodhpur. Talk to the team and plan your machine face to face.",
     "Ansiom Technologies is based in Basni 2nd Phase, Jodhpur. If your workshop is nearby, you can plan your machine with us in person.",
     """
## Sandstone is our home stone

Jodhpur is known for its sandstone, used for jali, cladding, pillars and carved fronts. It is softer than granite and carves quickly, but its layers can split. Tool choice, depth per pass and how the slab is held matter more than raw power.

## Machines that fit local work

- Carved panels and jali: [engraving machines](/machines/stone-cnc/category/engraving)
- Pillars and balusters: [pillar lathes](/machines/stone-cnc/category/lathes)
- Metal parts for handicraft and furniture: [fiber laser](/machines/fiber-laser)

## Visit us

Our address is 57 Dwarika Nagar, Basni 2nd Phase, Jodhpur 342005. Please call first, so the right person is there. Bring a piece of your stone or a photo of the work.
     """,
     ["double-head-stone-engraving-cnc", "single-pillar-multifunction-cnc-lathe", "atl-3015-fiber-laser-cutting-machine"],
     [("Can I visit before I buy?", "Yes. Call or send a WhatsApp message first, so we can plan the time.")])

page("cnc-machine-in-jaipur", "CNC Machines in Jaipur | AT CNC",
     "Stone CNC machines for Jaipur's marble carvers and murti makers: sculpture, engraving and pillar machines, supplied from Jodhpur.",
     "Jaipur's workshops are known for marble murti and fine carving. We supply them from Jodhpur, about 340 km away by road.",
     """
## Murti and figure work

Much of Jaipur's carving is full figures in white marble. Figures need a machine that can reach behind arms and folds. Look at our [sculpture machines](/machines/stone-cnc/category/sculpture) with five or more axes, and plan for hand finishing of faces.

## Small workshops

Many carving units work in small spaces. Send us your floor plan, the door width and your power supply before you choose a size.

## Delivery and setup

The machine travels by road from Jodhpur. Transport, unloading and installation are part of your quote.
     """,
     ["5-axis-sculpture-making-cnc", "5-6-axis-sculpture-carving-cnc", "single-head-stone-engraving-cnc"], indexable=False)

page("cnc-machine-in-ahmedabad", "CNC Machines in Ahmedabad | AT CNC",
     "Stone CNC and fiber laser machines for Ahmedabad: temple stonework, interiors and metal fabrication. Supplied from Jodhpur.",
     "Ahmedabad has both temple stone workshops and a large metal industry. We supply machines for both from Jodhpur, about 450 km away by road.",
     """
## Temple stonework

Gujarat's temple builders work in marble and sandstone, with repeated panels, pillars and toran pieces. A [double head engraving machine](/machines/stone-cnc/double-head-stone-engraving-cnc) suits repeated panels. [Pillar lathes](/machines/stone-cnc/category/lathes) handle columns.

## Sheet metal

For cabinets, brackets and machine parts, our [ATL 3015 fiber laser](/machines/fiber-laser/atl-3015-fiber-laser-cutting-machine) cuts sheets up to 1530 × 3050 mm.

## Plan your site

Check three-phase supply and floor level early. They decide how soon a machine can start after it arrives.
     """,
     ["double-head-stone-engraving-cnc", "dual-pillar-dual-function-cnc-lathe", "atl-3015-fiber-laser-cutting-machine"], indexable=False)

page("cnc-machine-in-delhi-ncr", "CNC Machines in Delhi NCR | AT CNC",
     "Stone and metal CNC machines for Delhi NCR: countertops, cladding and sheet metal. Supplied from Jodhpur with installation.",
     "Workshops in Delhi, Noida, Gurugram and Faridabad serve interiors, façades and fabrication. We supply them from Jodhpur, about 600 km away by road.",
     """
## Countertops and interiors

Kitchen tops need clean edges, mitres and sink cutouts. Our [5-axis bridge saw](/machines/stone-cnc/5-axis-stone-bridge-saw) does these in one setup. For straight sizing, a twin-blade cutter may be enough.

## Cladding and feature walls

Repeated façade panels suit [multi-head engraving machines](/machines/stone-cnc/category/engraving).

## Before delivery

Lorry entry times and unloading space are tight in many industrial areas of the region. Tell us about them when you ask for a quote, so delivery can be planned.
     """,
     ["5-axis-stone-bridge-saw", "double-head-stone-engraving-cnc", "atl-3015-fiber-laser-cutting-machine"], indexable=False)

page("cnc-machine-in-mumbai", "CNC Machines in Mumbai | AT CNC",
     "Stone cutting and profiling machines for Mumbai's interior and countertop workshops, supplied from Jodhpur with installation.",
     "Mumbai's stone work is mostly interiors: countertops, vanity tops, stairs and lobbies. Space is costly, so one machine often has to do several jobs.",
     """
## One machine, several jobs

A [multipurpose machine](/machines/stone-cnc/category/multipurpose) combines spindles with blades or a rotary axis. That can replace two smaller machines where floor space is short.

## Edges and mitres

For profiled edges, look at our [profiling machines](/machines/stone-cnc/single-head-stone-profiling-cnc). For mitred aprons and sink cutouts, look at the [5-axis bridge saw](/machines/stone-cnc/5-axis-stone-bridge-saw).

## Humid air

Sea air and monsoon humidity are hard on rails and electronics. Keep the lubrication filled, and place the control cabinet in a dry, ventilated spot.
     """,
     ["5-axis-stone-bridge-saw", "single-head-stone-profiling-cnc", "4-axis-single-head-multipurpose-stone-cnc"], indexable=False)

page("cnc-machine-in-bengaluru", "CNC Machines in Bengaluru | AT CNC",
     "Granite cutting, engraving and wire saw machines for Bengaluru and Karnataka, supplied from Jodhpur with installation and training.",
     "Karnataka is granite country, and many of its processing units are around Bengaluru. Granite is hard, so power, cooling and tooling decide the result.",
     """
## From block to slab

For blocks, our [CNC diamond wire saw](/machines/stone-cnc/cnc-diamond-wire-saw) takes up to 20 tons and cuts up to 3000 × 2000 × 1500 mm.

## Slabs and monuments

Lettering and relief on polished granite suit our [engraving machines](/machines/stone-cnc/category/engraving) with 7.5 kW water-cooled spindles. Plan for slower passes than in marble.

## Distance and service

Bengaluru is far from Jodhpur. Ask us how service visits and spare parts will work for your site before you order, and have it written into the quote.
     """,
     ["cnc-diamond-wire-saw", "double-head-stone-engraving-cnc", "5-axis-stone-bridge-saw"], indexable=False)


# --- Articles: the old posts, rewritten without unsourced figures and unknown products ---------------
def post(slug, title, seo_title, description, excerpt, published, text, machines):
    check(slug, seo_title, description)
    content = body(text)
    minutes = max(1, round(len(re.sub(r"<[^>]+>", " ", content).split()) / 200))
    ref = f"(select id from blog_posts where slug = {q(slug)})"
    sql.append(f"update blog_post_translations set title = {q(title)}, excerpt = {q(excerpt)}, body_html = {q(content)}, reading_minutes = {minutes}, "
               f"seo_title = {q(seo_title)}, seo_description = {q(description)}, is_complete = true where locale = 'en' and post_id = {ref};")
    sql.append(f"update blog_posts set status = 'PUBLISHED', published_at = '{published}', updated_at = now() where slug = {q(slug)};")
    for machine in machines:
        sql.append(f"insert into blog_post_machines (post_id, machine_id) select {ref}, id from machines where slug = {q(machine)};")


post("how-to-choose-cnc-bridge-saw", "How to choose a CNC bridge saw for your stone workshop", "How to Choose a CNC Bridge Saw | AT CNC",
     "Table size, axes, blade, power and service: five checks before you buy a CNC bridge saw for granite and marble.",
     "Five checks to make before you spend money on a bridge saw.", "2026-04-05T04:30:00Z",
     """
A bridge saw is often the first large machine in a stone workshop, and everything after it depends on its cuts. These five checks help you choose one that fits your work.

## 1. Measure your slabs

Write down the largest slab you buy and the thickest one you cut. The table must hold the first, and the blade must get through the second. Do not buy for a slab you see once a year.

## 2. Count your angled cuts

Straight cuts need only a simple machine. Mitred edges need a blade that tilts. If you make mitres, curves and sink cutouts for the same countertop, a 5-axis machine can do them without moving the slab.

## 3. Match the blade and the motor

A larger blade cuts deeper but needs more power. Harder stone needs a slower feed. Ask the supplier which feed speed they recommend for your stone and thickness, and see it on a test cut. Our [5-axis bridge saw](/machines/stone-cnc/5-axis-stone-bridge-saw) uses a 15 kW main motor and blades from 360 to 700 mm.

## 4. Try the controls

Ask your own operator to import a drawing and place it on a slab. DXF import saves time when drawings come from an architect.

## 5. Ask about service in writing

- Who installs the machine, and how many days of training are included?
- Which parts are kept in stock?
- How is a fault handled, by phone or by visit?
- What does the warranty cover, and for how long?

> Always ask for a test cut on your own stone. Look at the lower edge, where chipping shows first.
     """, ["5-axis-stone-bridge-saw"])

post("fiber-laser-maintenance-tips", "Five maintenance habits for a fiber laser cutting machine", "Fiber Laser Maintenance: 5 Habits | AT Laser",
     "Protective lens, nozzle, chiller, rails and focus: five simple habits that keep a fiber laser cutting cleanly.",
     "Short daily and weekly checks keep the cut clean and help you spot problems early.", "2026-03-28T04:30:00Z",
     """
Most cutting problems on a fiber laser start with something small: a dirty lens, a worn nozzle or warm cooling water. These habits catch them early. Always follow the manual of your own machine first.

## 1. Look at the protective lens

Spatter and fumes settle on the protective lens. A dirty lens absorbs light and heats up. Switch the machine off, work in a clean place, and use the cleaning method from the manual. Replace the lens if it has marks that do not come off.

## 2. Check the nozzle before each shift

The hole should be round and centred on the beam. A damaged or off-centre nozzle disturbs the gas, which leaves burr on one side of the cut.

## 3. Take care of the chiller

- Check the water level and temperature
- Use the type of water or coolant the maker recommends
- Keep the air filter clean, especially in dusty workshops
- Change the water at the interval in the manual

## 4. Keep rails and racks clean

Metal dust mixes with grease and grinds the rails. Wipe them, then lubricate with the product named in the manual.

## 5. Check the focus

If piercing becomes uneven on sheet that used to cut well, run the head calibration. Keep a test file and one good sample to compare with.

> Keep a simple logbook beside the machine. Dates, parts changed and cut settings make every service call shorter.
     """, ["atl-3015-fiber-laser-cutting-machine"])

post("5axis-cnc-stone-processing", "3-axis or 5-axis: what stone workshops gain from each", "3-Axis or 5-Axis CNC for Stone? | AT CNC",
     "What a 5-axis stone CNC can do that a 3-axis machine cannot, and when three axes are still the better choice.",
     "Five axes reach places three cannot. That does not make them right for every workshop.", "2026-03-15T04:30:00Z",
     """
A 3-axis machine moves the tool left and right, forward and back, and up and down. The tool always points the same way. A 5-axis machine can also tilt and turn the tool.

## What three axes do well

- Lettering and flat engraving
- Relief panels without undercuts
- Repeated borders and patterns

Programs are simpler, and operators learn them faster. If this is your main work, a [3-axis engraving machine](/machines/stone-cnc/category/engraving) is a sound choice.

## What five axes add

- Mitres and bevels at different angles in one setup
- Undercuts behind an arm, a leaf or a fold
- Curved surfaces with a better finish, because the tool can follow them
- Fewer times you lift and clamp the stone

## What it asks of you

Five axes need more from the software and from the operator. You need full 3D models, a suitable CAM program and time to learn. Ask which software is supported, and who trains your team.

## Four axes are a middle way

For pillars and balusters, a rotary axis is often what you need, not a tilting head. See our [multipurpose machines](/machines/stone-cnc/category/multipurpose) and [lathes](/machines/stone-cnc/category/lathes).
     """, ["5-axis-sculpture-making-cnc", "5-axis-stone-bridge-saw"])

post("industry-4-stone-fabrication", "Digital steps that help a stone workshop, without new jargon", "Digital Steps for Stone Workshops | AT CNC",
     "Digital drawings, saved programs, a tool log and planned service: simple steps for a stone workshop before buying more automation.",
     "Before paying for automation, get these four simple things right.", "2026-03-01T04:30:00Z",
     """
“Industry 4.0” sounds like robots and screens. For most stone workshops the useful part is simpler: use the data you already have.

## 1. Work from digital drawings

Ask architects for DXF files. Retyping sizes from paper is where many mistakes start. If you measure on site, draw the result once and use the same file for the quote and the cut.

## 2. Save programs so others can find them

Use one folder for each customer and one clear name for each part. Add the stone, the tool and the speed that worked. The next order then starts from a known good setting.

## 3. Log your tools

Write down when a tool or blade was fitted and what it cut. After a few months you know how long each lasts in each stone, and you can price jobs with real numbers.

## 4. Plan service by hours

Machines need care after running hours, not after something breaks. Note the hours each week and plan oiling, cleaning and checks around them.

## Then think about automation

With these in place you can see where time is really lost: waiting, loading, cutting or finishing. Spend money there first.
     """, [])

post("granite-marble-cnc-guide", "Granite and marble on a CNC machine: what changes", "Granite vs Marble on a CNC Machine | AT CNC",
     "Granite and marble need different tools, speeds and cooling on a CNC machine. A practical guide for stone workshops.",
     "The same program behaves differently in granite and in marble. Here is why.", "2026-02-15T04:30:00Z",
     """
Granite and marble look alike as polished slabs, but they cut very differently.

## Hardness

Granite contains quartz and feldspar, which are hard and wear tools quickly. Marble is mostly calcite, which is much softer. Expect shallower passes and slower feed in granite.

## Tools

Use diamond tools made for the stone you cut. A bond that works well in granite can glaze over in marble, and the other way round. Ask your tool supplier for the right bond, and keep separate tools for each stone.

## Cooling water

Water cools the tool and carries away dust. Stone dust that contains silica is dangerous to breathe. Cut wet, keep the water clean and give your team proper masks.

## Cracks and veins

Marble often breaks along its veins. Check the slab under good light, support it fully, and begin fine detail away from a vein. In granite, chipping at edges is the more common problem.

## Surface

Marble reacts with acid, so choose cleaners with care. Granite takes longer to polish but is less sensitive.

> Start each new stone with a small test piece. Write the settings on it and keep it on the shelf.
     """, ["single-head-stone-engraving-cnc", "double-head-stone-engraving-cnc"])

post("pillar-column-cnc-processing", "Making stone pillars on a CNC lathe, step by step", "How Stone Pillars Are Made on a CNC | AT CNC",
     "From block to finished stone pillar on a CNC lathe: blank, roughing, shaping, engraving and finishing, with tips for each step.",
     "From rough blank to finished column, and what to check at each step.", "2026-02-01T04:30:00Z",
     """
A stone pillar turns slowly while a blade or a spindle cuts it. The steps are similar on every [stone lathe](/machines/stone-cnc/category/lathes).

## 1. Prepare the blank

Cut a square blank a little larger than the finished pillar. Check it for cracks, because a hidden crack can open while the stone turns. Mark the centre on both ends.

## 2. Mount and balance

Clamp the blank on its centres and turn it slowly by hand or at low speed first. An off-centre blank shakes the machine and spoils the surface.

## 3. Rough shaping

The saw blade makes many cuts side by side and leaves thin fins. These are broken off, and the blade then moves along the profile.

## 4. Fine shaping

A second pass with smaller steps brings the pillar to size. Leave a little stone for polishing.

## 5. Engraving

Flutes, spirals and carved bands need an engraving spindle and controlled rotation. Not every lathe has one, so check before you buy.

## 6. Finish

Polish on the machine if you can, while the pillar is still centred. Move it with soft slings and support it in two places.

## Typical sizes

Our lathes typically take lengths from 1500 to 3600 mm. The diameter depends on how many pillars turn at once. [Compare the four models](/solutions/pillar-carving-cnc-lathe).
     """, ["single-pillar-multifunction-cnc-lathe", "dual-pillar-basic-cnc-lathe", "quad-pillar-cnc-lathe"])

OUT.write_text("\n".join(sql) + "\n", encoding="utf8", newline="\n")
print(len(sql), "statements ->", OUT.name)
