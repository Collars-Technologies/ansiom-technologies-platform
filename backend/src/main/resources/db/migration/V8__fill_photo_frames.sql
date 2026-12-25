-- Five pictures have a backdrop of their own and were square or wide, which left bare edges on the cards.
-- These versions continue the backdrop to 4:3. The machine itself is unchanged.
create temporary table framed (slug text, width int, height int, bytes bigint, checksum text) on commit drop;
insert into framed values
  ('stone-engraving-single-heavy-duty', 1672, 1254, 54430, 'bc2f5f6357a80f34ca1978ae87d2fe6e22249ced3768c8faa466f636d7bae84a'),
  ('stone-profiling-double-head', 1365, 1024, 69998, '89584724744d49947b4c88dcf94009506cb82a23a34753094f61a3eb96695742'),
  ('stone-4axis-multipurpose-single-head', 1365, 1024, 27374, '344395c6b8f8adcf0900457bdd5efde52d46ff5b3118f6913e8b079552e70ba8'),
  ('stone-sculpture-carving-5-6-7-axis', 2000, 1500, 322570, 'd2a2d8fa0147e4a3a80fbafbc3f6521194c15de0b53c2e10cd94cf992d9f8083'),
  ('laser-1', 1536, 1152, 81116, '56549647ce1d1d92c48ea2dee1a7e4f68ede5bbf77bf277b797f7a98ea0f2619');
update media_assets a
   set storage_key = 'images/seed/' || f.slug || '-frame.webp',
       width = f.width, height = f.height, bytes = f.bytes, checksum = f.checksum,
       version = a.version + 1
  from framed f
 where a.storage_key = 'images/seed/' || f.slug || '.webp';
