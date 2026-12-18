// Demo data copied verbatim from sample() in the reference SiteKanakku (2).html (legacy shape, rupees).
// legacy.test.ts checks it still matches the reference. Convert with fromLegacy() before use.
import type { LegacyData, LegacyTxn } from "./legacy";

export function legacySample(): LegacyData {
  const P=[
   {id:'p1',name:'Selvi Residence',nameTa:'செல்வி இல்லம்',loc:'Velachery, Chennai',locTa:'வேளச்சேரி, சென்னை',client:'Mrs. Selvi R.',budget:7800000,status:'ongoing',start:'2026-04-10',end:'2027-03-31',
    ms:[{id:'m1',label:'Booking advance',amt:1500000,due:'2026-04-10',paid:true},{id:'m2',label:'Foundation done',amt:1800000,due:'2026-06-20',paid:true},{id:'m3',label:'Ground floor roof',amt:1800000,due:'2026-09-30',paid:true},{id:'m4',label:'First floor roof',amt:1500000,due:'2026-10-25',paid:false},{id:'m5',label:'Plastering & flooring',amt:1200000,due:'2027-01-15',paid:false}]},
   {id:'p2',name:'Rahman Duplex (G+1)',nameTa:'ரஹ்மான் டூப்ளக்ஸ் (G+1)',loc:'Medical College Rd, Thanjavur',locTa:'மெடிக்கல் காலேஜ் சாலை, தஞ்சாவூர்',client:'Mr. Abdul Rahman',budget:5200000,status:'ongoing',start:'2026-07-01',end:'2027-05-30',
    ms:[{id:'m6',label:'Booking advance',amt:1000000,due:'2026-07-01',paid:true},{id:'m7',label:'Plinth level',amt:1200000,due:'2026-09-15',paid:true},{id:'m8',label:'Ground floor roof',amt:1200000,due:'2026-10-12',paid:false}]},
   {id:'p3',name:'Kumar Clinic',nameTa:'குமார் கிளினிக்',loc:'Thillai Nagar, Trichy',locTa:'தில்லை நகர், திருச்சி',client:'Dr. S. Kumar',budget:3600000,status:'planning',start:'2026-12-01',end:'2027-08-30',ms:[{id:'m9',label:'Booking advance',amt:500000,due:'2026-11-20',paid:false}]},
   {id:'p4',name:'Meena Villa',nameTa:'மீனா வில்லா',loc:'Anna Nagar, Madurai',locTa:'அண்ணா நகர், மதுரை',client:'Mrs. Meena K.',budget:4100000,status:'completed',start:'2025-06-01',end:'2026-05-15',ms:[]}
  ];
  const Q=[
   {id:'c1',type:'contractor',name:'Murugan Masonry',trade:'Masonry & concrete',phone:'98400 11223'},
   {id:'c2',type:'contractor',name:'Siva Electricals',trade:'Electrical',phone:'94440 55667'},
   {id:'c3',type:'contractor',name:'Joseph Plumbing',trade:'Plumbing',phone:'90030 77889'},
   {id:'v1',type:'vendor',name:'Ramco Cement Agency',trade:'Cement',phone:'044 2245 1100'},
   {id:'v2',type:'vendor',name:'Sri Balaji Steels',trade:'TMT steel',phone:'98410 33445'},
   {id:'v3',type:'vendor',name:'Cauvery Sand & Aggregates',trade:'M-sand, jelly',phone:'97890 22110'}
  ];
  let n=0;const T: LegacyTxn[]=[];const t=(date: string,p: string,kind: string,amt: number,gst: number,party?: string,note?: string)=>T.push({id:'t'+(++n),date,p,kind,amt,gst,party:party||'',note:note||'',by:'u1'});
  // Selvi Residence
  t('2026-04-10','p1','receipt',1500000,18,'','Booking advance');
  t('2026-06-22','p1','receipt',1800000,18,'','Foundation stage');
  t('2026-10-02','p1','receipt',1800000,18,'','GF roof stage');
  t('2026-04-28','p1','bill',920000,28,'v1','Cement 2,100 bags');
  t('2026-05-05','p1','payment',920000,0,'v1');
  t('2026-05-12','p1','bill',1380000,18,'v2','TMT 18 t');
  t('2026-05-20','p1','payment',1000000,0,'v2');
  t('2026-06-02','p1','bill',310000,5,'v3','M-sand 40 units');
  t('2026-06-03','p1','payment',310000,0,'v3');
  t('2026-07-30','p1','bill',1650000,18,'c1','Masonry RA bill 1–3');
  t('2026-08-05','p1','payment',1350000,0,'c1');
  t('2026-09-18','p1','bill',240000,18,'c2','Conduit & first fix');
  t('2026-09-25','p1','payment',150000,0,'c2');
  t('2026-10-10','p1','bill',420000,28,'v1','Cement 950 bags');
  // Rahman Duplex
  t('2026-07-01','p2','receipt',1000000,18,'','Booking advance');
  t('2026-09-16','p2','receipt',1200000,18,'','Plinth stage');
  t('2026-07-20','p2','bill',560000,28,'v1','Cement 1,250 bags');
  t('2026-07-22','p2','payment',560000,0,'v1');
  t('2026-08-04','p2','bill',840000,18,'v2','TMT 11 t');
  t('2026-08-10','p2','payment',600000,0,'v2');
  t('2026-09-01','p2','bill',720000,18,'c1','Footing & plinth');
  t('2026-09-08','p2','payment',650000,0,'c1');
  t('2026-10-05','p2','bill',95000,18,'c3','Sump & drain lines');
  // Meena Villa (closed out)
  t('2025-06-01','p4','receipt',4100000,18,'','All stages');
  t('2025-08-01','p4','bill',3450000,18,'c1','Turnkey civil');
  t('2025-08-02','p4','payment',3450000,0,'c1');
  // Entries added by the site supervisor
  T.push({id:'t'+(++n),date:'2026-10-12',p:'p1',kind:'bill',amt:38000,gst:18,party:'c3',note:'Plumbing first fix',by:'u2'});
  T.push({id:'t'+(++n),date:'2026-10-14',p:'p1',kind:'payment',amt:60000,gst:0,party:'c1',note:'Mason weekly wages',by:'u2',status:'pending'});
  const U=[
   {id:'u1',name:'You',role:'owner',phone:'',sites:[]},
   {id:'u2',name:'Murugan',role:'supervisor',phone:'98400 00002',sites:['p1']},
   {id:'u3',name:'Priya (Auditor)',role:'accountant',phone:'98400 00003',sites:[]},
   {id:'u4',name:'Mrs. Selvi R.',role:'client',phone:'98400 00004',sites:['p1']}
  ];
  const RQ=[{id:'r1',tx:'t27',by:'u2',text:'Plumbing bill should be ₹36,000, not ₹38,000',at:'2026-10-13T09:00:00'}];
  const LG=[{at:'2026-10-14T18:10:00',by:'u2',msg:'Added: Paid ₹60,000 (waiting for approval)'},{at:'2026-10-13T09:00:00',by:'u2',msg:'Request correction: Plumbing bill should be ₹36,000, not ₹38,000'},{at:'2026-10-12T17:45:00',by:'u2',msg:'Added: Bill ₹38,000'}];
  return {projects:P,parties:Q,txns:T,users:U,requests:RQ,log:LG,sample:true};
}
