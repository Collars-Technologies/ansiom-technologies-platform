-- Files move from the old website into our own storage. Rows keep their id; storage_key says where the
-- file is, and MEDIA_PUBLIC_URL turns the key into an address. The files are in backend/media-seed.
-- media_legacy keeps the old address and checksum of each file for the inventory.

do $$ begin
  if exists (select 1 from media_assets where provider_id not like 'legacy:%') then
    raise exception 'media_assets has files in other storage. Copy them to the new storage first.';
  end if;
end $$;

create table media_legacy (
  storage_key varchar(300) primary key,
  old_url     varchar(1000) not null,
  old_bytes   bigint        not null,
  old_md5     varchar(64)
);

alter table media_assets rename column provider_id to storage_key;
-- The picture was made or changed with AI, or shows a similar machine. The website says so.
alter table media_assets add column illustrative boolean not null default false;

create temporary table moved (id_url varchar(1000), storage_key varchar(300), width integer, height integer,
  bytes bigint, checksum varchar(64), illustrative boolean) on commit drop;
insert into moved values
  ('https://ansiomtech.com/at-cnc-5axis-stone-center.png', 'images/seed/at-cnc-5axis-stone-center.webp', 1024, 1024, 30888, 'f3ee82549e3c76f2bee3018efaacb948620087c6a5d171dfffb456f9b63e470a', true),
  ('https://ansiomtech.com/at-cnc-logo.png', 'images/seed/at-cnc-logo.webp', 1024, 1024, 17486, 'f5949ddf9c1a98d2215777337d3d28bcb93b4799e7864edcbd96ce67cbeeee4b', false),
  ('https://ansiomtech.com/blog-5axis-future.png', 'images/seed/blog-5axis-future.webp', 2000, 1091, 340284, 'e736b81120e05b5a5bb96b7cdb2f4e0a7368642aa201de152ed0c6516e984a31', true),
  ('https://ansiomtech.com/blog-fiber-laser-maintenance.png', 'images/seed/blog-fiber-laser-maintenance.webp', 2000, 1091, 340284, 'e736b81120e05b5a5bb96b7cdb2f4e0a7368642aa201de152ed0c6516e984a31', true),
  ('https://ansiomtech.com/catalogue-3axis-stone-engraving.png', 'images/seed/catalogue-3axis-stone-engraving.webp', 741, 1024, 87212, '81fbd5ec28dbf0341db5efd2eabaace259fa834b47f1489797985e25fb424752', false),
  ('https://ansiomtech.com/catalogue-pillar-carving.png', 'images/seed/catalogue-pillar-carving.webp', 691, 1024, 73674, '52abd76444c2bb1a463b99c6011c00cdfc6e991090d9d9ca445f98866bbe64d9', false),
  ('https://ansiomtech.com/catalogues/ansiom-atl-fiber-laser-catalogue.pdf', 'documents/seed/ansiom-atl-fiber-laser-catalogue.pdf', null, null, 13210154, 'f19a43ff506125045cd11fbf566ab04edef88ccee9d240fade04dd6369c89c79', false),
  ('https://ansiomtech.com/machines/at-cnc-3axis-bridge-saw.png', 'images/seed/at-cnc-3axis-bridge-saw.webp', 2000, 1091, 147880, 'fe86cf9760dfa4caa33a1c4c3f91b245e9634d7ce7f0414e4bd05d0f024fc6ca', true),
  ('https://ansiomtech.com/machines/at-cnc-5axis-machining-center.png', 'images/seed/at-cnc-5axis-machining-center.webp', 1072, 804, 36850, '69c01ae0544ffcef322ec7bc78f33d1ff48ebe73e5d5fe4e740ac7bfb22d11bd', false),
  ('https://ansiomtech.com/machines/diamond-wire-saw-cnc.jpg', 'images/seed/diamond-wire-saw-cnc.webp', 2000, 1091, 227380, '96c6555d85c80ad5e94078f74e37e327e1d2a0b0656b7bf19a4453f3a06ccf1f', true),
  ('https://ansiomtech.com/machines/dual-75kw-fixed-saw-blade-cnc.png', 'images/seed/dual-75kw-fixed-saw-blade-cnc.webp', 1288, 966, 61476, '79d319f9a8e754c226372b4e55ca1244e39e94e203cfa35f4b9d75c3d0725e2d', true),
  ('https://ansiomtech.com/machines/dual-75kw-rotating-saw-blade-cnc.png', 'images/seed/dual-75kw-rotating-saw-blade-cnc.webp', 1288, 966, 61476, '79d319f9a8e754c226372b4e55ca1244e39e94e203cfa35f4b9d75c3d0725e2d', true),
  ('https://ansiomtech.com/machines/laser/laser-1.jpg', 'images/seed/laser-1.webp', 1536, 1024, 83556, '8ac6eac5dd3f568cc53e43f339c2d736bfeabb853d3ad25f634ce09bfc520725', false),
  ('https://ansiomtech.com/machines/laser/laser-2.jpg', 'images/seed/laser-2.webp', 1448, 1086, 159438, 'c3ec2c234a9034e7f4e3cb32a190e56d0f1f460528bef72f15042f8f0c479c51', false),
  ('https://ansiomtech.com/machines/laser/laser-3.jpg', 'images/seed/laser-3.webp', 1345, 1009, 50938, '4a1e7bdffaf358f4ce18681835b256600dd0b38a506754e5d03eb6644df9c24e', false),
  ('https://ansiomtech.com/machines/laser/laser-4.jpg', 'images/seed/laser-4.webp', 1268, 951, 38362, '904bd0c0cd6ee9088495dac76aaa90decf56ec1d9efbf0c25ca067360696f357', false),
  ('https://ansiomtech.com/machines/robotic-arm-7-axis-coming-soon.png', 'images/seed/robotic-arm-7-axis-coming-soon.webp', 2000, 1500, 85482, '8408e8b675555338d012eaa2e0b7cc317577cde2a7fdfda81c635710cf13f7d5', false),
  ('https://ansiomtech.com/machines/semi-spindle-and-lathe-cnc.png', 'images/seed/semi-spindle-and-lathe-cnc.webp', 1442, 1082, 55328, '2d52508b862a24857b494ddd33b9ac271368207e510d9292cbeb71dd4a7dcc55', true),
  ('https://ansiomtech.com/machines/stone-4axis-multipurpose-double-head.png', 'images/seed/stone-4axis-multipurpose-double-head.webp', 1294, 970, 74434, '72499b9bb5ad1ad5a6c5ad1fc86be16668b08c62fb68946cb5c2717027d214c6', true),
  ('https://ansiomtech.com/machines/stone-4axis-multipurpose-single-head.png', 'images/seed/stone-4axis-multipurpose-single-head.webp', 1024, 1024, 27930, 'd3e1235db6411c1857bb78c9662cffc39aaec4edbf9dc90fd490975796036789', true),
  ('https://ansiomtech.com/machines/stone-bridge-saw-5axis-jusan.jpg', 'images/seed/stone-bridge-saw-5axis-jusan.webp', 785, 589, 29094, 'bbc59888bff10b66fc52b96f0e9726f6a6df3be10e63577b701d1043a40faf25', false),
  ('https://ansiomtech.com/machines/stone-carving-lathe-single-head-3-axis.png', 'images/seed/stone-carving-lathe-single-head-3-axis.webp', 2000, 1091, 181104, 'd5f3fd06181f873a7706ee8bb8d0c4c1bfa072c04638dbc4419c7b65990965df', true),
  ('https://ansiomtech.com/machines/stone-carving-triple-head.png', 'images/seed/stone-carving-triple-head.webp', 755, 1024, 95246, 'b16d525c3e54ade53ec2e95045097b191c59948ce838ef805b39f0f08db929b6', false),
  ('https://ansiomtech.com/machines/stone-engraving-2445-without-bed.png', 'images/seed/stone-engraving-2445-without-bed.webp', 872, 654, 18148, '3a0deb0ac961a423dcda26196fe30d095a2d6dce6ec279a81a25e9858ac5bf64', false),
  ('https://ansiomtech.com/machines/stone-engraving-double-head.png', 'images/seed/stone-engraving-double-head.webp', 1122, 1402, 135574, '33f111a14169e8963212ee338743a4ae0871abe7db27725e45e83b206e57c794', false),
  ('https://ansiomtech.com/machines/stone-engraving-single-heavy-duty.png', 'images/seed/stone-engraving-single-heavy-duty.webp', 1254, 1254, 59632, '402b6dafa24f7591bf5f6a68d066f864d19a44c3be80b3b37bad5cda476f604c', true),
  ('https://ansiomtech.com/machines/stone-lathe-dual-pillar-basic.png', 'images/seed/stone-lathe-dual-pillar-basic.webp', 924, 693, 50022, 'ede83390aabf7b4bfa323d6744e95f78182dc4f192c4285654fb8b695bda7af4', true),
  ('https://ansiomtech.com/machines/stone-lathe-dual-pillar-dual-function.jpg', 'images/seed/stone-lathe-dual-pillar-dual-function.webp', 1624, 1218, 79278, '9d4f817a9b255ed3f96c328ec15518f5fa6bf77a02969dc971cd06160ac3b8ba', false),
  ('https://ansiomtech.com/machines/stone-lathe-quad-pillar-high-efficiency.png', 'images/seed/stone-lathe-quad-pillar-high-efficiency.webp', 1024, 1024, 159740, 'a87f1ab706d8f0c268f6a6e7111120634e8c1d7a76ae03b434ed0aac5790c79d', true),
  ('https://ansiomtech.com/machines/stone-lathe-single-pillar-multi-function.png', 'images/seed/stone-lathe-single-pillar-multi-function.webp', 870, 653, 20440, 'f801c17c2408d8b0f6bc57092221c1907d41406833410170b1c1136d90518726', false),
  ('https://ansiomtech.com/machines/stone-multifunction-tilting-rotary-blade.png', 'images/seed/stone-multifunction-tilting-rotary-blade.webp', 1294, 970, 74434, '72499b9bb5ad1ad5a6c5ad1fc86be16668b08c62fb68946cb5c2717027d214c6', true),
  ('https://ansiomtech.com/machines/stone-profiling-double-head.png', 'images/seed/stone-profiling-double-head.webp', 1024, 1024, 79410, '7601b3c3ec167094ed24021ac1dd9bebc48e487f8190b5456d8e3ca05caf22cc', false),
  ('https://ansiomtech.com/machines/stone-profiling-single-head.png', 'images/seed/stone-profiling-single-head.webp', 1244, 933, 47096, '55eb3f00eaeee6462e56c6b38848bcb4b7374b5b36babd8da173a8810f6d01c2', true),
  ('https://ansiomtech.com/machines/stone-sculpture-carving-5-6-7-axis.png', 'images/seed/stone-sculpture-carving-5-6-7-axis.webp', 2000, 1091, 352844, 'f43b52e8c4cc0757d755079497d1c1b869c37a381a85572451251799ebf39ab5', true),
  ('https://ansiomtech.com/machines/stone-sculpture-carving-5-6-axis.png', 'images/seed/stone-sculpture-carving-5-6-axis.webp', 1324, 993, 54614, '3a8181db02560729cf95d90cd5c6170b2bd29ef0dd37478db908dd28a1ade68f', true),
  ('https://ansiomtech.com/machines/stone-sculpture-making-4-axis.png', 'images/seed/stone-sculpture-making-4-axis.webp', 698, 1024, 83124, 'abcd084ee6520a3edf0733c0b52716f6f3efa91e4157a74d1fc553f858c7210c', false),
  ('https://ansiomtech.com/machines/stone-sculpture-making-5-axis.png', 'images/seed/stone-sculpture-making-5-axis.webp', 1072, 804, 36850, '69c01ae0544ffcef322ec7bc78f33d1ff48ebe73e5d5fe4e740ac7bfb22d11bd', false),
  ('https://ansiomtech.com/machines/stone-statue-double-head-making.jpeg', 'images/seed/stone-statue-double-head-making.webp', 568, 456, 44204, '41b2b9c788cb227ef91a094bf0128db69c9fa8b196b6eeb9eb58c12c36b6024a', false),
  ('https://ansiomtech.com/machines/stone-tilting-spindle-4axis-double-head.png', 'images/seed/stone-tilting-spindle-4axis-double-head.webp', 1047, 785, 37826, 'a07511f8dd8178018bb746b2e4486397e0ce14441a0da4575ebd46a8fbd54e5f', true),
  ('https://ansiomtech.com/pdf-7axis-robot-2.png', 'images/seed/pdf-7axis-robot-2.webp', 717, 717, 11490, 'b2e1b0901bdb9c6093bc0d087cdb6cdd660b59db0bdf60d7671e73492bf121de', false),
  ('https://ansiomtech.com/usecases/laser/cut-metal-05.jpg', 'images/seed/cut-metal-05.webp', 504, 400, 13060, 'a721fcd114dced1af358e85db7aba74f6ca818c322d2a7ef106418b94fa37890', false),
  ('https://ansiomtech.com/usecases/laser/cut-metal-06.jpg', 'images/seed/cut-metal-06.webp', 516, 346, 14440, '01b23be263944e784423fb870fa0e10c29ff6a4e076bad6f186620d5b1595695', false),
  ('https://ansiomtech.com/usecases/laser/cut-metal-08.jpg', 'images/seed/cut-metal-08.webp', 438, 292, 7264, '4f87e88b2b0bb9f3c9e76ae97c06235e0cce2d573b2b2de1624c361346c66a99', false),
  ('https://ansiomtech.com/usecases/laser/cut-metal-12.jpg', 'images/seed/cut-metal-12.webp', 720, 480, 22218, 'e34636c7689e5de95d8694d7940389fcadef30f9b9efee6989d8cc8c1fd18730', false),
  ('https://ansiomtech.com/usecases/laser/cut-metal-15.jpg', 'images/seed/cut-metal-15.webp', 592, 396, 18654, '6c7a047f96c2a97c8cf3c1143232872dbaa3fd3352dd071ca8cbe97d968d6731', false),
  ('https://ansiomtech.com/usecases/laser/cut-metal-16.jpg', 'images/seed/cut-metal-16.webp', 550, 366, 17592, '68d7c21cb22ee064925ed5bba0b499da7a3dda2c60a3f075340f78fb6492603c', false),
  ('https://ansiomtech.com/usecases/laser/metal-cut-action-1.jpg', 'images/seed/metal-cut-action-1.webp', 1600, 1016, 136552, '9c6fe7359469f10a02fae3f5a270400875eee7b69653ca5a68599ec77b4a5708', false),
  ('https://ansiomtech.com/usecases/laser/metal-cut-action-2.jpg', 'images/seed/metal-cut-action-2.webp', 1333, 2000, 187492, 'e29ca908a869345a890c7025eb529fa5b8a6a0a576ef2fc9e83694067720ac28', false);

insert into media_legacy
select m.storage_key, a.url, a.bytes, a.checksum from media_assets a join moved m on m.id_url = a.url;

update media_assets a
   set storage_key = m.storage_key, width = m.width, height = m.height, bytes = m.bytes,
       checksum = m.checksum, illustrative = m.illustrative, updated_at = now(), version = version + 1
  from moved m where m.id_url = a.url;
alter table media_assets drop column url;

-- Photos from the client's own product book ("AT CNC 3 PRODUCT BOOK.pdf").
insert into media_assets (kind, storage_key, width, height, bytes, checksum, alt_en, alt_hi) values
  ('IMAGE', 'images/seed/double-head-stone-engraving-book.webp', 544, 408, 24060, '702097dc17273cd58f8baa50c7ab7724ead4c4f8c91813cf88178ae2268db059', 'AT CNC double head stone engraving machine with a slab on the bed', 'स्लैब के साथ AT CNC डबल हेड स्टोन एनग्रेविंग मशीन'),
  ('IMAGE', 'images/seed/2445-stone-engraving-without-bed-full.webp', 395, 296, 6992, '9fbfba4398d28aef18b5ff6b63718db166ffcf5f3e0c7a991eb567ef1fe9c6fe', '2445 stone engraving gantry without bed, with its control cabinet', 'कंट्रोल कैबिनेट के साथ बिना बेड की 2445 स्टोन एनग्रेविंग मशीन'),
  ('IMAGE', 'images/seed/triple-head-stone-carving.webp', 362, 272, 9132, '09194133b89244734d190db86357574074e159be687577fc5e9061697881cf99', 'Triple head stone carving CNC machine', 'ट्रिपल हेड स्टोन कार्विंग CNC मशीन'),
  ('IMAGE', 'images/seed/4-5-axis-stone-sculpture-machine.webp', 927, 695, 44882, '3703e9e43c80301e4e43674ce5cba774508dd84a8138da7bc02b3ac7181ab296', '4 and 5 axis 3D stone sculpture machine with rotary table and control cabinet', 'रोटरी टेबल और कंट्रोल कैबिनेट के साथ 4 और 5 एक्सिस 3D स्टोन स्कल्प्चर मशीन'),
  ('IMAGE', 'images/seed/stone-baluster-column-machine.webp', 691, 518, 30564, '4dce9c7b0c5901cd3b528476ab4ea2c15dd40c330699fa9b277d2902477256cb', 'Stone baluster and column machine with two saw blades', 'दो सॉ ब्लेड वाली स्टोन बलस्टर और कॉलम मशीन'),
  ('IMAGE', 'images/seed/5-axis-bridge-saw-front.webp', 857, 643, 23148, '40d118244d72a1136bbdeefe4c12df39b8625475ee88e1aa08fdd52af7cb8fea', '5 axis stone bridge saw seen from the front', 'सामने से 5 एक्सिस स्टोन ब्रिज सॉ'),
  ('IMAGE', 'images/seed/diamond-wire-saw.webp', 690, 517, 25138, '8304c0028129f79d4d7742f5d4e5be0a9f7e1e4e394caed227f6ef2cc12f7dbf', 'CNC diamond wire saw with a stone block on the table', 'टेबल पर पत्थर के ब्लॉक के साथ CNC डायमंड वायर सॉ'),
  ('IMAGE', 'images/seed/diamond-wire-saw-cutting.webp', 600, 450, 39710, '7f7d626138602fcba888a741b026a37720f479f8fcbe603f3213acdb3213d5dd', 'Diamond wire saw cutting a stone block', 'पत्थर का ब्लॉक काटती डायमंड वायर सॉ'),
  ('IMAGE', 'images/seed/fiber-laser-side.webp', 672, 504, 16846, 'c8a3689f3e5b4efea4d813a21cc1f44887724786614e3c42479fdb0584a110ed', 'Open bed fiber laser cutting machine, side view', 'ओपन बेड फाइबर लेजर कटिंग मशीन, साइड से'),
  ('IMAGE', 'images/seed/fiber-laser-front.webp', 622, 466, 10974, 'cdc922dd92efba3721513a9f3a701d652609defcfbcbce1c5aaba5805584821e', 'Open bed fiber laser cutting machine, front view', 'ओपन बेड फाइबर लेजर कटिंग मशीन, सामने से'),
  ('IMAGE', 'images/seed/fiber-laser-back.webp', 622, 466, 11426, '7c393b718bd089b8e6a9a79ec0a41963443073ad209bb9914e63e39901fcc2d9', 'Open bed fiber laser cutting machine, back view', 'ओपन बेड फाइबर लेजर कटिंग मशीन, पीछे से'),
  ('IMAGE', 'images/seed/wood-router-rotary.webp', 380, 285, 9360, 'e6f2ab2fc0e0b65f3c70603c680d3e7f958f91e9cb45282f24fe4d704dd1fcef', 'Wood CNC router with rotary axis', 'रोटरी एक्सिस वाला वुड CNC राउटर'),
  ('IMAGE', 'images/seed/wood-router-single-head.webp', 328, 246, 5614, '1bbcf8d4b6916efd221641450825424d15f9b6f345ac82ce07e82245351a5e44', 'Single head wood CNC router', 'सिंगल हेड वुड CNC राउटर'),
  ('IMAGE', 'images/seed/double-head-stone-profiling-book.webp', 669, 502, 24068, 'ecd4e51a1cbbbe0708b46281eeaa1613ed9c6d7333a3e36214aa1ad3c2dcb5f2', 'Double head stone profiling CNC machine', 'डबल हेड स्टोन प्रोफाइलिंग CNC मशीन');

create temporary table new_hero (slug varchar(120), old_key varchar(300), new_key varchar(300)) on commit drop;
insert into new_hero values
  ('double-head-stone-engraving-cnc', 'images/seed/stone-engraving-double-head.webp', 'images/seed/double-head-stone-engraving-book.webp'),
  ('2445-stone-engraving-cnc-without-bed', 'images/seed/stone-engraving-2445-without-bed.webp', 'images/seed/2445-stone-engraving-without-bed-full.webp'),
  ('quad-pillar-cnc-lathe', 'images/seed/stone-lathe-quad-pillar-high-efficiency.webp', 'images/seed/stone-baluster-column-machine.webp'),
  ('cnc-diamond-wire-saw', 'images/seed/diamond-wire-saw-cnc.webp', 'images/seed/diamond-wire-saw.webp'),
  ('3-kw-fiber-laser-cutting-machine', 'images/seed/metal-cut-action-1.webp', 'images/seed/fiber-laser-side.webp'),
  ('triple-head-stone-carving-cnc', null, 'images/seed/triple-head-stone-carving.webp'),
  ('4-axis-sculpture-making-cnc', null, 'images/seed/4-5-axis-stone-sculpture-machine.webp'),
  ('7-axis-robotic-arm', null, 'images/seed/robotic-arm-7-axis-coming-soon.webp'),
  ('cnc-wood-machines', null, 'images/seed/wood-router-rotary.webp');
-- Only while the machine still shows the old photo. A photo chosen in the admin panel stays.
update machine_media x set media_id = n.id
  from new_hero h join machines m on m.slug = h.slug
  join media_assets o on o.storage_key = h.old_key join media_assets n on n.storage_key = h.new_key
 where x.machine_id = m.id and x.role = 'HERO' and x.media_id = o.id;
insert into machine_media (machine_id, sort_order, media_id, role)
select m.id, coalesce((select max(sort_order) + 1 from machine_media where machine_id = m.id), 0), n.id, 'HERO'
  from new_hero h join machines m on m.slug = h.slug join media_assets n on n.storage_key = h.new_key
 where not exists (select 1 from machine_media where machine_id = m.id and role = 'HERO');

create temporary table new_gallery (pos integer, slug varchar(120), storage_key varchar(300)) on commit drop;
insert into new_gallery values
  (0, 'double-head-stone-engraving-cnc', 'images/seed/stone-engraving-double-head.webp'),
  (1, 'quad-pillar-cnc-lathe', 'images/seed/stone-lathe-quad-pillar-high-efficiency.webp'),
  (2, 'cnc-diamond-wire-saw', 'images/seed/diamond-wire-saw-cutting.webp'),
  (3, 'cnc-diamond-wire-saw', 'images/seed/diamond-wire-saw-cnc.webp'),
  (4, '3-kw-fiber-laser-cutting-machine', 'images/seed/fiber-laser-front.webp'),
  (5, '3-kw-fiber-laser-cutting-machine', 'images/seed/fiber-laser-back.webp'),
  (6, '3-kw-fiber-laser-cutting-machine', 'images/seed/metal-cut-action-1.webp'),
  (7, 'double-head-stone-profiling-cnc', 'images/seed/double-head-stone-profiling-book.webp'),
  (8, '5-axis-stone-bridge-saw', 'images/seed/5-axis-bridge-saw-front.webp'),
  (9, '5-axis-sculpture-making-cnc', 'images/seed/4-5-axis-stone-sculpture-machine.webp'),
  (10, 'cnc-wood-machines', 'images/seed/wood-router-single-head.webp');
insert into machine_media (machine_id, sort_order, media_id, role)
select m.id,
       coalesce((select max(sort_order) from machine_media where machine_id = m.id), -1)
         + row_number() over (partition by m.id order by g.pos),
       n.id, 'GALLERY'
  from new_gallery g join machines m on m.slug = g.slug join media_assets n on n.storage_key = g.storage_key
 where not exists (select 1 from machine_media where machine_id = m.id and media_id = n.id);

-- This photo carries the name of another manufacturer, so it must not stand for our machine.
delete from machine_media x using media_assets a
 where a.id = x.media_id and a.storage_key = 'images/seed/stone-lathe-dual-pillar-dual-function.webp';
