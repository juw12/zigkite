
// Supplier messages and what the reader must make of them. Real public price lists first, then invented ones.
const base={currency:'USD',today:'2026-12-22',price:24,product:'A5 sketchbook',need:200};
const cases=[
// --- Real wording from public pages of printers and suppliers
{name:'QinPrinting unit and total per quantity',options:{currency:'GBP',price:24},text:`Dear Anna,
Thank you for contacting QinPrinting.
Here is the quotation for your book:
100 pcs: £12.36/pc, total £1,236
500 pcs: £3.52/pc, total £1,758
1000 pcs: £2.50/pc, total £2,498
The above price is EXW, do not include shipping.`,
 want:{currency:'GBP',rows:[[100,12.36],[500,3.52],[1000,2.5]],whole:false,extra:null,days:null,until:null,notes:[/Shipping is not in the price/]}},
{name:'Print Bureau totals',options:{currency:'GBP',price:4},text:`Hi, prices for your flyers:
100 £31
250 £45
500 £54
Setup fee of £12. Delivery is free.`,
 want:{currency:'GBP',rows:[[100,31],[250,45],[500,54]],whole:true,extra:12}},
{name:'King Fu minimum only',text:`MOQ 500pcs
Lead time 7 ~ 15 days
Sample fee is 60-80usd/style`,
 want:{rows:[],days:15,extra:null,notes:[/sample/i]}},
{name:'Jembatan Mas',options:{currency:'IDR',price:60000},text:`Harga cetak buku:
100 pcs Rp16.500
300 pcs Rp15.000
500 pcs Rp14.000
1.000 pcs Rp13.000`,
 want:{currency:'IDR',rows:[[100,16500],[300,15000],[500,14000],[1000,13000]],whole:false}},
{name:'Brosur Kilat',options:{currency:'IDR',price:60000},text:`100 = Rp24.000, 200 = Rp23.700, 500 = Rp23.600, 1.000 = Rp23.500`,
 want:{currency:'IDR',rows:[[100,24000],[200,23700],[500,23600],[1000,23500]],whole:false}},
{name:'Digibook ranges, over 301',options:{currency:'IDR',price:60000},text:`10-50 pcs Rp30.800
51-300 pcs Rp28.600
over 301 pcs Rp26.400`,
 want:{currency:'IDR',rows:[[10,30800],[51,28600],[301,26400]]}},
{name:'Montee, one line, over 2000',options:{currency:'IDR',price:250000},text:`Unit price per piece, by total order quantity. The larger the order, the lower the unit price. Shipping is not included. Basic Shirt: 4–10 pcs Rp 180.000, 11–50 pcs Rp 130.000, 51–200 pcs Rp 100.000, 201–500 pcs Rp 80.000, 501–1000 pcs Rp 65.000, 1001–2000 pcs Rp 55.000, Over 2000 pcs Rp 50.000.`,
 want:{currency:'IDR',rows:[[4,180000],[11,130000],[51,100000],[201,80000],[501,65000],[1001,55000],[2001,50000]],whole:false,extra:null,notes:[/Shipping is not in the price/]}},
{name:'Alibaba, one value per line',text:`100 - 499 pieces
$1.74
500 - 4,999 pieces
$1.41
5,000 - 9,999 pieces
$1.32
>= 10,000 pieces
$0.94`,
 want:{currency:'USD',rows:[[100,1.74],[500,1.41],[5000,1.32],[10000,.94]],whole:false}},
{name:'Alibaba, across with tabs',text:`100 - 499 pieces\t500 - 4,999 pieces\t5,000 - 9,999 pieces\t>= 10,000 pieces
$1.74\t$1.41\t$1.32\t$0.94`,
 want:{rows:[[100,1.74],[500,1.41],[5000,1.32],[10000,.94]]}},
{name:'Alibaba price before the quantity, lead time table',text:`$0.50 (100-499 pcs), $0.30 (500-999 pcs), $0.25 (1,000-4,999 pcs), $0.11 (>=5,000 pcs)
Quantity (pieces)\t1 - 1000\t1001 - 5000\t> 5000
Lead time (days)\t7\t20\tTo be negotiated`,
 want:{rows:[[100,.5],[500,.3],[1000,.25],[5000,.11]],days:20,notes:[/longest one is filled in/]}},
{name:'Screen Printing Bali, starting price',options:{currency:'IDR',price:400000},text:`Start from IDR 165 k / pc. Screen setup: Cheaper per piece at higher volume. Lead time 7–10 days. 50% to start production, balance on delivery.`,
 want:{rows:[],days:10,notes:[/starting price/]}},
{name:'Armey, discounts only',options:{currency:'IDR'},text:`Kuantiti Order: 100 - 299 Pcs Diskon 8%, Fasilitas: Sample Proofing Gratis + Voucher Bebas Ongkir Kargo.`,
 want:{rows:[],notes:[/not counted/i]}},
{name:'Arvi, price range',options:{currency:'IDR',price:200000},text:`KAOS: Combed Soft 30s 60k - 80k. Sablon Max Ukuran A3 - 3 Warna. Note: Harga bisa berubah sewaktu-waktu menyesuaikan harga material. Proses produksi kurang lebih 10 hari, tergantung jumlah dan urutan produksi.`,
 want:{rows:[],days:10,notes:[/is a range/]}},
{name:'Ozza, weeks and no shipping',options:{currency:'IDR',price:200000},text:`Harga belum termasuk ongkos kirim keluar kota. Proses produksi amannya 2-4 minggu setelah fix desain, namun bisa dinego untuk deadlinenya.`,
 want:{rows:[],days:28,extra:null,notes:[/Shipping is not in the price/]}},
{name:'Playing cards, totals for sets',text:`Custom card manufacturing, EXW, 100 sets USD 1800, 500 sets USD 3030`,
 want:{currency:'USD',rows:[[100,1800],[500,3030]],whole:true,extra:null}},
// --- Invented, but written the way people write
{name:'Plain e-mail with everything',text:`Hi Juwen,

Thanks for your enquiry. Quotation no. Q-2231.

A5 sketchbook, 120 gsm uncoated, thread sewn, lay-flat.

100 copies: $5.20 each
300 copies: $3.60 each
500 copies: $3.00 each

Setup: $60
Shipping to Singapore: $30
Lead time: 24 days
Price valid until 15 January 2027.

Best regards,
Mei Lin
North Press Ltd`,
 want:{vendor:'North Press Ltd',currency:'USD',rows:[[100,5.2],[300,3.6],[500,3]],whole:false,extra:90,days:24,until:'2027-01-15',ref:'Q-2231',spec:/120 gsm/}},
{name:'Table with a heading row',text:`Qty\tUnit price\tTotal
100\t$5.20\t$520.00
300\t$3.60\t$1,080.00
500\t$3.00\t$1,500.00`,
 want:{rows:[[100,5.2],[300,3.6],[500,3]],whole:false}},
{name:'Table with only totals',text:`Quantity | Total price
100 | $520
300 | $1,080
500 | $1,500`,
 want:{rows:[[100,520],[300,1080],[500,1500]],whole:true}},
{name:'Table turned on its side',text:`Quantity: 100 300 500
Unit price: $5.20 $3.60 $3.00`,
 want:{rows:[[100,5.2],[300,3.6],[500,3]],whole:false}},
{name:'Slashes and a colon',text:`100/300/500 pcs: 5.2/3.6/3.0 USD`,
 want:{currency:'USD',rows:[[100,5.2],[300,3.6],[500,3]],whole:false}},
{name:'Price before the quantity',text:`$5.20 for 100 pcs, $3.60 for 300 pcs, $3.00 for 500 pcs`,
 want:{rows:[[100,5.2],[300,3.6],[500,3]],whole:false}},
{name:'Minimum and price on two lines',text:`MOQ: 300 pcs
Price: USD 3.60/pc
Delivery time: 24 days after deposit`,
 want:{rows:[[300,3.6]],whole:false,days:24}},
{name:'WhatsApp in Indonesian',options:{currency:'IDR',price:60000},text:`[22/12/26 09.41] Percetakan Maju: Halo kak
[22/12/26 09.42] Percetakan Maju: Untuk 100 pcs 16.5rb/pcs, 300 pcs 15rb/pcs, 500 pcs 14rb/pcs
[22/12/26 09.42] Percetakan Maju: Belum termasuk ongkir ya kak
[22/12/26 09.43] Percetakan Maju: Pengerjaan 7 hari kerja`,
 want:{currency:'IDR',rows:[[100,16500],[300,15000],[500,14000]],whole:false,extra:null,days:10,notes:[/Shipping is not in the price/,/7 working days/]}},
{name:'No currency, thousands with ribu',options:{currency:'IDR',price:60000},text:`Minimal order 50 pcs
50 pcs 25 ribu
100 pcs 22 ribu
Ongkir 150 ribu
Selesai 2 minggu`,
 want:{currency:'IDR',rows:[[50,25000],[100,22000]],extra:150000,days:14}},
{name:'Price per dozen',text:`Price is $36 per dozen, MOQ 10 dozen.`,
 want:{rows:[[120,3]],whole:false,notes:[/divided by 12/]}},
{name:'Price per thousand',text:`1,000 labels: $45 per 1,000
5,000 labels: $30 per 1,000`,options:{price:1,need:1000,product:'Labels'},
 want:{rows:[[1000,.045],[5000,.03]],whole:false}},
{name:'One bare amount above the selling price is a total',text:`For 300 sketchbooks the price is $1,080. Shipping included. 3 weeks.`,
 want:{rows:[[300,1080]],whole:true,extra:0,days:21,notes:[/read as the total/]}},
{name:'One bare amount that could be either',text:`20 pcs $15`,
 want:{rows:[[20,null]],notes:[/for one or for all/]}},
{name:'A bare total without a quantity',text:`We can do it for $520.`,
 want:{rows:[],notes:[/does not say for how many/]}},
{name:'Two versions with the same quantities',text:`Option A, hardcover
100 pcs $6.20 each
300 pcs $4.10 each
Option B, softcover
100 pcs $5.20 each
300 pcs $3.60 each`,
 want:{rows:[],notes:[/Paste only/]}},
{name:'Phone numbers and an address do not count',text:`Jl. Raya Bogor No. 45, Jakarta 13710
WA 0812-3456-7890, tel +62 21 8765 4321
100 pcs @ Rp 16.500
300 pcs @ Rp 15.000`,options:{currency:'IDR',price:60000},
 want:{currency:'IDR',rows:[[100,16500],[300,15000]],whole:false,extra:null,days:null}},
{name:'Quoted request under the answer',text:`Hi, 300 pcs is $3.60 each, delivered. 20 days.

On Mon, Dec 21, 2026 at 9:14 AM Juwen <me@example.com> wrote:
> Could you quote 100, 300 and 500 copies? My budget is $1,000.`,
 want:{rows:[[300,3.6]],extra:0,days:20}},
{name:'Spaces as thousands',options:{currency:'EUR',price:24},text:`1 000 pcs: 2,50 € each
2 000 pcs: 2,10 € each
Delivery: 85 €`,
 want:{currency:'EUR',rows:[[1000,2.5],[2000,2.1]],extra:85}},
{name:'European decimals',options:{currency:'EUR',price:24},text:`250 Stück/pcs: 3,85 €/pcs
500 pcs: 3,10 €/pcs
Versand/shipping 1.250,00 €`,
 want:{currency:'EUR',rows:[[250,3.85],[500,3.1]],extra:1250}},
{name:'Minimum inside the list',text:`Minimum order is 200 pcs.
100 pcs $5.00/pc
200 pcs $4.00/pc
500 pcs $3.00/pc`,
 want:{rows:[[200,4],[500,3]],notes:[/smallest order is 200/]}},
{name:'Minimum below the first price',options:{need:60},text:`MOQ 50 pcs. 100 pcs $5.00/pc, 500 pcs $3.00/pc`,
 want:{rows:[[100,5],[500,3]],notes:[/first price is for 100/]}},
{name:'Several shipping prices',text:`500 pcs at $2.10/pc.
Shipping by air: $320, by sea: $140.
Production 15 days, air 5 days, sea 30 days.`,
 want:{rows:[[500,2.1]],extra:null,days:null,notes:[/more than one shipping price/,/Production takes 15 days/]}},
{name:'Production plus one delivery time',text:`300 pcs $3.60 each
Production: 10 working days
Shipping: 5 days`,
 want:{rows:[[300,3.6]],days:19,notes:[/10 working days are counted as 14 days/,/14 \+ 5/]}},
{name:'Another currency',text:`500 pcs RMB 15 each`,want:{rows:[],notes:[/RMB/]}},
{name:'Two currencies per line',text:`100 pcs: $5.20 (Rp 86.000) each
300 pcs: $3.60 (Rp 59.500) each`,want:{currency:'USD',rows:[[100,5.2],[300,3.6]]}},
{name:'Valid for 30 days with a dated letter',text:`Date: 10 December 2026
Quotation: NP-0457
500 pcs, unit price USD 3.00
This quotation is valid for 30 days.`,
 want:{rows:[[500,3]],until:'2027-01-09',ref:'NP-0457'}},
{name:'Valid for 14 days without a date',text:`500 pcs USD 3.00/pc, valid for 14 days`,
 want:{rows:[[500,3]],until:'2027-01-05',notes:[/counted from today/]}},
{name:'Indonesian letter',options:{currency:'IDR',price:60000},text:`PT Grafika Mandiri
No: 123/SPH/XII/2026
Penawaran harga cetak sketchbook A5
Bahan isi HVS 100 gsm, jilid benang
Jumlah 200 eksemplar, harga satuan Rp 27.500,-
Jumlah 500 eksemplar, harga satuan Rp 21.000,-
Ongkos kirim Jakarta Rp 180.000,-
Waktu pengerjaan 14 hari
Harga berlaku sampai 31 Desember 2026`,
 want:{vendor:'PT Grafika Mandiri',currency:'IDR',rows:[[200,27500],[500,21000]],whole:false,extra:180000,days:14,until:'2026-12-31',ref:'123/SPH/XII/2026',spec:/HVS/}},
{name:'Percent tax stays a note',text:`200 pcs: $4.40 each. Shipping $25. Prices exclude 9% GST.`,
 want:{rows:[[200,4.4]],extra:25,notes:[/Tax is not in the price/]}},
{name:'Sizes, pages and paper weights are not prices',text:`A5 (148 x 210 mm), 96 pages, 120gsm, 4/0 cover, 1 pantone
300 pcs — $3.60/pc
500 pcs — $3.00/pc`,
 want:{rows:[[300,3.6],[500,3]],whole:false}},
{name:'More quantities than fit',text:`50 $6.00
100 $5.50
200 $5.00
300 $4.50
400 $4.30
500 $4.00
750 $3.80
1000 $3.50
2000 $3.00
3000 $2.80
5000 $2.50`,
 want:{rows:[[200,5],[300,4.5],[400,4.3],[500,4],[750,3.8],[1000,3.5],[2000,3],[3000,2.8],[5000,2.5]],notes:[/11 quantities/]}},
{name:'Nothing to read',text:`Thanks, I will check with the factory and come back to you.`,
 want:{rows:[],extra:null,days:null,until:null,ref:null}},
{name:'Free delivery on a condition',text:`200 pcs $4.40 each. Free delivery for orders over $1,000.`,
 want:{rows:[[200,4.4]],extra:null,notes:[/condition/]}},
{name:'Setup without shipping',text:`100 pcs $5.20 each, 300 pcs $3.60 each. One-time setup fee $60.`,
 want:{rows:[[100,5.2],[300,3.6]],extra:null,notes:[/\$?60/]}},
{name:'Pence',options:{currency:'GBP',price:2},text:`500 stickers at 31p each
1000 stickers at 22p each`,
 want:{currency:'GBP',rows:[[500,.31],[1000,.22]]}},

// --- Second set, written before looking at what the reader does with it
{name:'2 Alibaba chat with emoji numbers',options:{price:19,need:500},text:`Hello dear friend 😊
Glad to receive your inquiry about the custom notebook.
1️⃣ MOQ: 500pcs
2️⃣ Price: 500pcs USD1.85/pc; 1000pcs USD1.52/pc; 3000pcs USD1.21/pc (EXW Shenzhen)
3️⃣ Sample time: 5-7 days, sample cost USD50, refundable after order
4️⃣ Mass production: 15-20 days
5️⃣ Payment: 30% deposit, 70% before shipment
Best regards
Coco`,
 want:{currency:'USD',rows:[[500,1.85],[1000,1.52],[3000,1.21]],whole:false,extra:null,days:20,notes:[/Shipping is not in the price/,/sample/i]}},
{name:'2 Prose with a price each',text:`Hi there! We'd love to help. For a run of 200 books we'd be at $4.85 per book, and if you go up to 500 it drops to $3.40 per book. Setup is included. Freight to Jakarta would be about $95. Turnaround is 3-4 weeks from approved proof.`,
 want:{rows:[[200,4.85],[500,3.4]],whole:false,extra:95,days:28}},
{name:'2 Totals said in words',text:`Total for 250 copies is $980, and for 500 copies it is $1,430. Both include delivery.`,
 want:{rows:[[250,980],[500,1430]],whole:true,extra:0}},
{name:'2 Pound sign and dates written out',options:{currency:'GBP',price:12},text:`Estimate EST-10442, 21st December 2026
300 x A5 notebooks £2.95 each
600 x A5 notebooks £2.20 each
Plates and make-ready £85
Carriage £22.50
Prices held until 31st January 2027. Ready 10 working days after sign-off.`,
 want:{currency:'GBP',rows:[[300,2.95],[600,2.2]],whole:false,extra:107.5,days:14,until:'2027-01-31',ref:'EST-10442'}},
{name:'2 Indonesian chat, short',options:{currency:'IDR',price:150000,product:'Kaos'},text:`min 24 pcs kak
24-49 pcs 85rb
50-99 pcs 78rb
100+ pcs 70rb
sudah termasuk sablon 1 warna, belum ongkir
proses 7-10 hari kerja`,
 want:{currency:'IDR',rows:[[24,85000],[50,78000],[100,70000]],whole:false,extra:null,days:14}},
{name:'2 Indonesian total price',options:{currency:'IDR',price:45000,product:'Buku'},text:`Halo, untuk cetak 500 buku total biayanya Rp 9.250.000, 1000 buku Rp 15.500.000. Biaya kirim Rp 350.000. Estimasi 10 hari.`,
 want:{currency:'IDR',rows:[[500,9250000],[1000,15500000]],whole:true,extra:350000,days:10}},
{name:'2 Column list with words',text:`Quantity\tPrice/pc\tLead time
500 pcs\tUSD 2.35\t15 days
1000 pcs\tUSD 1.98\t18 days
3000 pcs\tUSD 1.60\t25 days
Shipping cost to be confirmed.`,
 want:{rows:[[500,2.35],[1000,1.98],[3000,1.6]],whole:false,extra:null,days:25}},
{name:'2 Copied from a PDF, cells on lines of their own',text:`Quantity
Unit Price
Amount
500
$2.35
$1,175.00
1000
$1.98
$1,980.00`,
 want:{rows:[[500,2.35],[1000,1.98]],whole:false}},
{name:'2 Comma list with units left out',text:`Pricing: 100 @ $6.10, 250 @ $4.35, 500 @ $3.20, 1000 @ $2.65. Allow $45 for shipping.`,
 want:{rows:[[100,6.1],[250,4.35],[500,3.2],[1000,2.65]],whole:false,extra:45}},
{name:'2 Ringgit',options:{currency:'MYR',price:60},text:`Dear customer,
A5 notebook hardcover
100pcs - RM18.90/pc
200pcs - RM14.50/pc
Delivery within Klang Valley RM35
Lead time 12 working days`,
 want:{currency:'MYR',rows:[[100,18.9],[200,14.5]],extra:35,days:17}},
{name:'2 Singapore dollars with GST',options:{currency:'SGD',price:30},text:`Qty 200: S$7.20/pc
Qty 400: S$5.10/pc
Prices are subject to 9% GST. Free delivery to one location in Singapore.`,
 want:{currency:'SGD',rows:[[200,7.2],[400,5.1]],extra:0,notes:[/Tax is not in the price/]}},
{name:'2 Plain dollar for an Australian plan',options:{currency:'AUD',price:30},text:`150 units - $6.40 ea
300 units - $4.90 ea
Freight $38`,
 want:{currency:'AUD',rows:[[150,6.4],[300,4.9]],extra:38,notes:[/read as AUD/]}},
{name:'2 Plan in rupiah, quote in dollars',options:{currency:'IDR',price:150000},text:`1000 pcs $1.20/pc, 2000 pcs $0.95/pc FOB Ningbo, 25 days`,
 want:{currency:'USD',rows:[[1000,1.2],[2000,.95]],extra:null,days:25}},
{name:'2 Only one quantity and an explicit total',text:`Here is your quote:
Quantity: 400
Total price: $1,560.00 (including shipping)
Valid until 02/28/2027`,
 want:{rows:[[400,1560]],whole:true,extra:0,until:'2027-02-28'}},
{name:'2 Unit price, quantity and total on lines of their own',text:`Quantity: 400 pcs
Unit price: $3.90
Setup: $50
Shipping: $80
Total: $1,690.00`,
 want:{rows:[[400,3.9]],whole:false,extra:130}},
{name:'2 A date that can be read two ways',text:`500 pcs $3.00/pc. Quote valid until 03/04/2027.`,
 want:{rows:[[500,3]],until:null,notes:[/day or the month first/]}},
{name:'2 Day first for euro',options:{currency:'EUR',price:20},text:`500 Stück zu 3,10 € pro Stück, gültig bis / valid until 03.04.2027`,
 want:{currency:'EUR',rows:[[500,3.1]],until:'2027-04-03'}},
{name:'2 End of the month',text:`500 pcs $3.00/pc. This offer is valid until the end of January.`,
 want:{rows:[[500,3]],until:'2027-01-31'}},
{name:'2 Setup per colour',options:{product:'Tote bag',price:18},text:`Canvas tote, screen print 1 colour
100 pcs $4.10
300 pcs $3.25
Screen charge $25 per colour
Shipping $60`,
 want:{rows:[[100,4.1],[300,3.25]],extra:null,notes:[/per colour/]}},
{name:'2 Shipping per piece',text:`300 pcs $3.60 each, shipping $0.35 per piece, 20 days`,
 want:{rows:[[300,3.6]],extra:null,days:20,notes:[/depends on the quantity/]}},
{name:'2 Shipping by quantity',text:`100 pcs $5.20/pc, shipping $30
300 pcs $3.60/pc, shipping $55
500 pcs $3.00/pc, shipping $80`,
 want:{rows:[[100,5.2],[300,3.6],[500,3]],extra:null,notes:[/shipping/i]}},
{name:'2 Rush price is not the price',text:`300 pcs $3.60 each, 15 days. Rush production 7 days +20%.`,
 want:{rows:[[300,3.6]],days:15}},
{name:'2 Carton facts',text:`500 pcs USD 2.10/pc
Packing: 50 pcs/ctn, 10 cartons, G.W. 14 kgs, carton size 45x32x28 cm, 0.4 cbm
Lead time 18 days`,
 want:{rows:[[500,2.1]],extra:null,days:18}},
{name:'2 Discount next to a price',text:`200 pcs $4.40/pc
500 pcs $3.60/pc
5% discount for orders paid upfront`,
 want:{rows:[[200,4.4],[500,3.6]],notes:[/not counted/i]}},
{name:'2 No setup fee',text:`250 copies $4.10 each, no setup fee, free shipping, 2 weeks`,
 want:{rows:[[250,4.1]],extra:0,days:14}},
{name:'2 Quantity in thousands',options:{price:3,need:2000,product:'Stickers'},text:`1k stickers $0.18 each
2k stickers $0.14 each
5k stickers $0.09 each`,
 want:{rows:[[1000,.18],[2000,.14],[5000,.09]],whole:false}},
{name:'2 Signature with company and phone',text:`500 pcs: US$2.75/pc
Delivery 14 days

Kind regards,
Daniel Tan
Sales Manager
Harbour Print Pte Ltd
+65 6123 4567 | 12 Tuas Avenue 8, Singapore 639225`,
 want:{vendor:'Harbour Print Pte Ltd',rows:[[500,2.75]],days:14,extra:null}},
{name:'2 Prices per hundred',options:{currency:'GBP',price:3},text:`500 labels at £12 per 100, 1,000 labels at £9.50 per 100, 5 days`,
 want:{currency:'GBP',rows:[[500,.12],[1000,.095]],days:5}},
{name:'2 Different products in one message',text:`A5 notebook 300 pcs $3.60 each
A6 notebook 300 pcs $2.90 each`,
 want:{rows:[],notes:[/Paste only/]}},
{name:'2 Question back, no price',text:`Hi, thanks for reaching out. How many pages do you need, and is it 100 or 200 copies? Our MOQ is 100.`,
 want:{rows:[],extra:null,days:null}},
{name:'2 Rp with ,00',options:{currency:'IDR',price:90000},text:`Harga: 100 pcs x Rp 35.000,00 = Rp 3.500.000,00
Ongkir Rp 45.000,00`,
 want:{currency:'IDR',rows:[[100,35000]],whole:false,extra:45000}},
{name:'2 Multiplication written out',text:`300 x $3.60 = $1,080
500 x $3.00 = $1,500`,
 want:{rows:[[300,3.6],[500,3]],whole:false}},
{name:'2 Sample price in front',text:`Sample: $35 (5 days)
Bulk: 300 pcs $3.60/pc, 500 pcs $3.00/pc (20 days)`,
 want:{rows:[[300,3.6],[500,3]],days:20,notes:[/sample/i]}},
{name:'2 Quote with a deposit sum',text:`400 pcs $3.90/pc = $1,560. Deposit $780 to start, balance $780 before shipping.`,
 want:{rows:[[400,3.9]],whole:false}},
{name:'2 Juta',options:{currency:'IDR',price:45000,product:'Katalog'},text:`Cetak 1000 katalog 12,5 juta, 2000 katalog 19 juta. Free ongkir Jabodetabek. 14 hari kerja.`,
 want:{currency:'IDR',rows:[[1000,12500000],[2000,19000000]],whole:true,extra:0,days:20}},
{name:'2 Bold marks and bullets',text:`*Quotation*
• *100 pcs* – $5.20 / pc
• *300 pcs* – $3.60 / pc
• Lead time: *3 weeks*
• Shipping: *$40 (DHL)*`,
 want:{rows:[[100,5.2],[300,3.6]],extra:40,days:21}},
// --- Third set: real wording found on 22 December 2026 (author forums, factory lists, workshop catalogues), and copies as phones make them
{name:'3 Forum copy of a printer quote, one line',options:{price:49},text:`Hardcover colour 200 units: $43.10 per book 1000 units: $12.07 per book 2000 units: $8.33 per book 2500 units: $7.58 per book`,
 want:{rows:[[200,43.1],[1000,12.07],[2000,8.33],[2500,7.58]],whole:false}},
{name:'3 Two books in one message',options:{price:49},text:`Color hardcover 250 units: $40.02 per book 500 units: $21.80 per book 1000 units: $12.59 per book
Softcover black-and-white 250 units: $15.48 per book 500 units: $9.10 per book 1000 units: $5.90 per book`,
 want:{rows:[],notes:[/Paste only/]}},
{name:'3 Markdown table',text:`| Quantity | Price |
| --- | --- |
| 250 | $ 13.28 |
| 500 | $ 7.18 |
| 1,000 | $ 4.12 |
| 1,500 | $ 3.10 |`,
 want:{rows:[[250,13.28],[500,7.18],[1000,4.12],[1500,3.1]],whole:false}},
{name:'3 Three printers side by side',text:`Quantity\tThomson\tNinja\tDTR
250\t$ 13.28\t$ 6.36\t$ 5.08
500\t$ 7.18\t$ 3.40\t$ 5.08
1,000\t$ 4.12\t$ 1.86\t$ 5.08`,
 want:{rows:[]}},
{name:'3 TMaker across, charges below',options:{currency:'MYR',price:79},text:`Quantity\t1-5 pcs\t6-30 pcs\t31-100 pcs\t101-300 pcs\t301-500 pcs\t501-1000 pcs\t1001-2000 pcs\t2001+ pcs
Price\tRM 50.00\tRM 35.00\tRM 25.00\tRM 20.00\tRM 18.00\tRM 16.00\tRM 15.00\tRM 14.00
Fixed Charges (Non-Refundable)
Block Charge: RM 80.00
Designer Fee: RM 100.00`,
 want:{currency:'MYR',rows:[[1,50],[6,35],[31,25],[101,20],[301,18],[501,16],[1001,15],[2001,14]],extra:null,notes:[/180/]}},
{name:'3 TMaker four versions',options:{currency:'MYR',price:79},text:`Quantity\t20-50 pcs\t51-100 pcs\t101-300 pcs
Plain\tRM 20.00\tRM 16.00\tRM 13.00
Simple\tRM 22.00\tRM 18.00\tRM 15.00
Normal\tRM 24.00\tRM 20.00\tRM 17.00`,
 want:{rows:[]}},
{name:'3 Bag factory chat',text:`Hi Heather Thank you for your interested on our bags. Follows is our suggest quotation. Fabric : RPET Non woven bag Size: 40W * 30H * 10D cm Handle: 2.5 * 60cm , with X stitching Printing: CMYK all over QTY: 800pcs Unit price : USD 1.25 ( Include Door to Door shipping) If you can confirm , we can make sample for your refer first before you order. Waiting to hear from you. Andy`,
 want:{currency:'USD',rows:[[800,1.25]],whole:false,extra:0}},
{name:'3 Buku softcover, satu kalimat',options:{currency:'IDR',price:60000},text:`Harga cetak buku softcover dengan spesifikasi lem panas adalah Rp 12.500 per eksemplar dengan MOQ 100 eks. Estimasi pengerjaan 6-10 hari kerja. Pembayaran DP 50% di awal dan pelunasan sebelum pengiriman. Penawaran ini berlaku selama 7 hari ke depan.`,
 want:{currency:'IDR',rows:[[100,12500]],days:14,until:'2026-12-29',extra:null}},
{name:'3 Agenda, harga mulai dari',options:{currency:'IDR',price:90000},text:`Untuk buku agenda, harga mulai dari Rp 35.000 (100 pcs). MOQ 20 pcs. Biaya desain Rp 50.000 per halaman. Pengerjaan 5-8 hari. DP 50% untuk mulai produksi. Harga berlaku selama 14 hari.`,
 want:{days:8,until:'2027-01-05',extra:null,notes:[/halaman/]}},
{name:'3 Totebag blacu',options:{currency:'IDR',price:60000,need:60},text:`Harga totebag bahan blacu adalah Rp 20.900/pcs untuk 100 pcs dan Rp 19.360/pcs untuk 300 pcs. MOQ 50 pcs. Estimasi pengerjaan 5-7 hari. DP 50% diperlukan sebelum proses produksi.`,
 want:{currency:'IDR',rows:[[100,20900],[300,19360]],days:7,notes:[/smallest order is 50/]}},
{name:'3 Softbox indikatif',options:{currency:'IDR',price:60000},text:`Harga untuk packaging softbox Rp 850 per pcs dengan MOQ 1.000 pcs. Pengerjaan 6-10 hari kerja setelah ACC dummy. DP 50% di muka. Harga ini bersifat indikatif dan wajib divalidasi tim sales.`,
 want:{currency:'IDR',rows:[[1000,850]],days:14}},
{name:'3 Baris katalog kaos',options:{currency:'IDR',price:150000,product:'Kaos'},text:`| 16 | Kaos Custom Sablon DTF High-Def (Kode: knv-035) | Bahan: Cotton Combed 30s + Tinta Dupont USA Spek: Sablon cetak warna gradasi tajam foto asli, lentur anti retak, tahan cuci mesin berulang. | 12 Pcs 5-8 Hari | Rp 70.000 | >=50 Pcs: Rp 66.500 >=300 Pcs: Rp 61.600 |`,
 want:{currency:'IDR',rows:[[12,70000],[50,66500],[300,61600]],days:8}},
{name:'3 Pins in pesos',text:`Mold fee P6,500
Unit price P90
Minimum 150pcs per design
6-8 weeks lead time (NO RUSH ORDERS)
Prices are VAT EX`,
 want:{rows:[],days:56,extra:null}},
{name:'3 Planner page with sample price',text:`500-999 pieces: US$2.90
1,000-4,999 pieces: US$2.09
≥5,000 pieces: US$1.49
Sample price: US$30`,
 want:{rows:[[500,2.9],[1000,2.09],[5000,1.49]],notes:[/sample/i]}},
{name:'3 Factory quotation form',text:`Quantity: 1000 sets
Price Per Unit (EX-Work): $4.35
Shipping Cost (DDU): $620
Tool fees & sampling cost: $350
Sample Lead-Time: 10 days
Mass production lead time: 35 days
Payment Terms: 40% deposit, 60% before shipping`,
 want:{rows:[[1000,4.35]],extra:970,days:35}},
{name:'3 UK book printer with run-on',options:{currency:'GBP',price:9},text:`Thank you for your enquiry. We are pleased to quote as follows:
To print and bind 500 copies £1,245.00
Run on per 100 copies £165.00
Delivery to one UK address included
Prices exclude VAT, books are zero rated
Turnaround 10-12 working days from approval of proofs
This quotation is valid for 30 days`,
 want:{currency:'GBP',rows:[[500,1245]],whole:true,extra:0,days:17,until:'2027-01-21'}},
{name:'3 German reply',options:{currency:'EUR',price:24},text:`100 Stück: 4,90 €
250 Stück: 3,75 €
500 Stück: 2,95 €
zzgl. 19% MwSt. Versand 12,50 €. Lieferzeit 10 Arbeitstage.`,
 want:{currency:'EUR',rows:[[100,4.9],[250,3.75],[500,2.95]],extra:null}},
{name:'3 Hi dear',text:`Hi dear, for A5 sketchbook 100pcs is $5.8/pc, 200pcs $4.9/pc, 500pcs $3.6/pc. Production 12-15 days after deposit.`,
 want:{rows:[[100,5.8],[200,4.9],[500,3.6]],days:15,extra:null}},
{name:'3 Candle line sheet',options:{product:'Soy candle'},text:`MOQ is 48 units (4 cases of 12). $7.50 each. Case pack 12. Lead time 3-4 weeks. Shipping calculated at checkout. Opening order $300 minimum.`,
 want:{rows:[[48,7.5]],days:28,extra:null}},
{name:'3 US shirt shop',options:{product:'T-shirt'},text:`24 shirts - $14.50 ea
48 shirts - $11.75 ea
72+ - $9.90 ea
Screens $20 each (2 needed)
Rush +20%`,
 want:{rows:[[24,14.5],[48,11.75],[72,9.9]],extra:null,notes:[/Screens/]}},
{name:'3 Table copied cell by cell, by column',text:`Quantity
100
250
500
Unit price
$6.20
$4.85
$3.90`,
 want:{rows:[[100,6.2],[250,4.85],[500,3.9]],whole:false}},
{name:'3 Table copied cell by cell, by row',text:`Quantity
Unit price
100
$6.20
250
$4.85
500
$3.90`,
 want:{rows:[[100,6.2],[250,4.85],[500,3.9]],whole:false}},
{name:'3 Cell by cell with totals',text:`Qty
Unit
Total
100
$6.20
$620.00
250
$4.85
$1,212.50`,
 want:{rows:[[100,6.2],[250,4.85]],whole:false}},
{name:'3 Price for each quantity',text:`Price for 300: $4.10
Price for 500: $3.55
Price for 1000: $2.80`,
 want:{rows:[[300,4.1],[500,3.55],[1000,2.8]],whole:false}},
{name:'3 Shipping is on us',text:`We can do 150 for $5 each or 300 for $4 each. Setup is a one-time $45. Shipping's on us.`,
 want:{rows:[[150,5],[300,4]],whole:false,extra:45}},
{name:'3 One total to the door',text:`Total $1,180 for 200 incl. freight to your door, 3 weeks.`,
 want:{rows:[[200,1180]],whole:true,extra:0,days:21}},
{name:'3 At 250, at 1k',text:`Unit cost at 250 = 3.95, at 500 = 3.10, at 1k = 2.45 (USD, FOB Ningbo)`,
 want:{currency:'USD',rows:[[250,3.95],[500,3.1],[1000,2.45]],whole:false,extra:null}},
{name:'3 Quantity times price is total',text:`Qty 200 @ $4.75 = $950.00
Qty 400 @ $3.90 = $1,560.00
Freight $85.00
Sales tax 8.25%
Grand total (200): $1,035.00`,
 want:{rows:[[200,4.75],[400,3.9]],whole:false,extra:85}},
{name:'3 Siang kak',options:{currency:'IDR',price:90000},text:`Siang kak, untuk 200pcs harganya 28rb/pcs ya, kalau 500pcs jadi 24rb. Ongkir ke Bandung 75rb. Jadi 10 hari kerja setelah DP. Minim order 100 pcs kak`,
 want:{currency:'IDR',rows:[[200,28000],[500,24000]],whole:false,extra:75000,days:14,quiet:[/smallest order/]}},
{name:'3 Per lusin, lusin pertama tanpa satuan',options:{currency:'IDR',price:90000},text:`Harga 1 lusin 540rb, 5 lusin 500rb/lusin, 10 lusin 460rb/lusin`,
 want:{currency:'IDR',rows:[[12,45000],[60,41666.66666667],[120,38333.33333333]]}},
{name:'3 Bucks and bare numbers',text:`I can do 100 units at 12 bucks a piece, 250 at 10, and anything over 500 at 8.50.`,
 want:{rows:[[100,12],[250,10],[501,8.5]],whole:false}},
{name:'3 Range depending on quantity',text:`Price: USD0.85-1.20/pc depending on quantity, MOQ 1000pcs`,
 want:{notes:[/range/]}},
{name:'3 Swiss francs',text:`1'000 pcs CHF 3.20
2'000 pcs CHF 2.70`,
 want:{rows:[],notes:[/CHF/]}},
{name:'3 Unit price with minimum in brackets',text:`$3.25/unit (500 min)
$2.75/unit (1,000+)
One time art setup $75
Shipping: quoted separately`,
 want:{rows:[[500,3.25],[1000,2.75]],whole:false,extra:null,notes:[/75/]}},
{name:'3 Price per 100 with a minimum',text:`Price per 100: $310. Minimum 300.`,
 want:{rows:[[300,3.1]],whole:false}},
{name:'3 Labels per M',options:{price:1.5,product:'Label'},text:`2,500 labels @ $68/M
5,000 labels @ $49/M
10,000 labels @ $38/M`,
 want:{rows:[[2500,.068],[5000,.049],[10000,.038]],whole:false}},
{name:'3 Two ways to ship',text:`200 pcs: $4.20/pc. Production: 15 days.
Delivery: 5 boxes, 62 kg, DHL Express 3-5 days $145; sea freight 30-35 days $60`,
 want:{rows:[[200,4.2]],extra:null,days:null,notes:[/shipping price/i,/15 days/]}},
{name:'3 Full spec with carton data',text:`Cover: 300gsm art card. Inner: 120gsm, 144 pages. Qty 300pcs x $3.85 = $1155. Carton 40x30x25cm, 20pcs/ctn, GW 12kg. Valid 15 days from 20 Dec 2026.`,
 want:{rows:[[300,3.85]],whole:false,until:'2027-01-04'}},
{name:'3 Unit and total in brackets',text:`50 units - $9.80/unit ($490)
100 units - $7.60/unit ($760)
250 units - $5.20/unit ($1,300)
We ship within 10 business days of proof approval. Flat-rate shipping $18.`,
 want:{rows:[[50,9.8],[100,7.6],[250,5.2]],whole:false,extra:18,days:14}},
{name:'3 Signature full of numbers',text:`Dear Sir,
300 pcs USD 3.70/pc
500 pcs USD 3.10/pc
Best regards,
Lily Chen
Sunrise Printing & Packaging Co., Ltd
Room 1203, Building 8, No. 266 Hualong Road, Dongguan 523000
Tel: 0769-2288 5566  Mob: 138 2255 7788
Reg. No. 91441900MA4UKX  Bank account 4000 1234 0910 0567`,
 want:{vendor:'Sunrise Printing & Packaging Co., Ltd',rows:[[300,3.7],[500,3.1]],extra:null,days:null}},
{name:'3 Price drops with a bigger order',text:`For your 200 it would be 6.40 USD each. If you double it to 400 the price is 5.10 USD each.`,
 want:{rows:[[200,6.4],[400,5.1]],whole:false}},
{name:'3 Discount list',text:`Price $6.00/pc
100-199 pcs: 5% off
200-499 pcs: 10% off
500+ pcs: 15% off`,
 want:{notes:[/off/]}},
{name:'3 Dutch post with a dash',options:{currency:'EUR',price:24},text:`250 stuks € 3,95 p.st.
500 stuks € 2,85 p.st.
Verzendkosten € 25,-`,
 want:{currency:'EUR',rows:[[250,3.95],[500,2.85]],whole:false}},
// --- Our own request, sent back in different ways
{name:"4 Sent back, signed",options:{product:"Dot-grid A5 sketchbook"},text:`Hello Ana,

Thanks for your request, see below.

Product: Dot-grid A5 sketchbook
Details: A5, 64 sheets, 140 gsm uncoated, lay-flat sewn
The sample must prove: Stays open flat on a desk for 60 seconds
Deliver to: Jakarta, Indonesia

Please fill in these lines and send them back:

200 pcs: USD 4.80 each
300 pcs: USD 4.10 each
500 pcs: USD 3.55 each
Smallest order: 100 pcs
Setup or plates, one time: USD 60
Shipping for 200 pcs: USD 95
Production time: 14 days
Shipping time: 5 days
Price valid until: 31 January 2027
Price of one sample: USD 25

Best regards,
Tom
Northline Print Ltd
`,
 want:{currency:"USD",rows:[[200, 4.8], [300, 4.1], [500, 3.55]],whole:false,extra:155,days:19,until:"2027-01-31",spec:"A5, 64 sheets, 140 gsm uncoated, lay-flat sewn"}},
{name:"4 Sent back, bare numbers",text:`Hello Ana,

Thanks for your request, see below.

Product: Dot-grid A5 sketchbook
Details: A5, 64 sheets, 140 gsm uncoated, lay-flat sewn
The sample must prove: Stays open flat on a desk for 60 seconds
Deliver to: Jakarta, Indonesia

Please fill in these lines and send them back:

200 pcs: 4.80 each
300 pcs: 4.10 each
500 pcs: 3.55 each
Smallest order: 200 pcs
Setup or plates, one time: 60
Shipping for 200 pcs: 95
Production time: 14 days
Shipping time: 5 days
Price valid until: 2027-01-31
Price of one sample: 25

Best regards,
Tom
Northline Print Ltd
`,
 want:{currency:"USD",rows:[[200, 4.8], [300, 4.1], [500, 3.55]],extra:155,days:19,until:"2027-01-31",notes:[/no currency/i]}},
{name:"4 Sent back, no setup",text:`Hello Ana,

Thanks for your request, see below.

Product: Dot-grid A5 sketchbook
Details: A5, 64 sheets, 140 gsm uncoated, lay-flat sewn
The sample must prove: Stays open flat on a desk for 60 seconds
Deliver to: Jakarta, Indonesia

Please fill in these lines and send them back:

200 pcs: USD 4.80 each
300 pcs: USD 4.10 each
500 pcs: USD 3.55 each
Smallest order: 200 pcs
Setup or plates, one time: USD none
Shipping for 200 pcs: USD 95
Production time: 10 working days
Shipping time: 3-5 days
Price valid until: 30 days
Price of one sample: free

Best regards,
Tom
Northline Print Ltd
`,
 want:{rows:[[200, 4.8], [300, 4.1], [500, 3.55]],extra:95,days:19,until:"2027-01-21"}},
{name:"4 Sent back, half empty",text:`Hello Ana,

Thanks for your request, see below.

Product: Dot-grid A5 sketchbook
Details: A5, 64 sheets, 140 gsm uncoated, lay-flat sewn
The sample must prove: Stays open flat on a desk for 60 seconds
Deliver to: Jakarta, Indonesia

Please fill in these lines and send them back:

200 pcs: USD 4.80 each
300 pcs: USD ____ each
500 pcs: USD ____ each
Smallest order: ____ pcs
Setup or plates, one time: USD ____
Shipping for 200 pcs: USD ____
Production time: 14 days
Shipping time: ____ days
Price valid until: ____
Price of one sample: USD ____

Best regards,
Tom
Northline Print Ltd
`,
 want:{rows:[[200, 4.8]],extra:null,days:14,until:null,notes:[/Left empty in the message: .*Setup/i]}},
{name:"4 Sent back, bare days",text:`Hello Ana,

Thanks for your request, see below.

Product: Dot-grid A5 sketchbook
Details: A5, 64 sheets, 140 gsm uncoated, lay-flat sewn
The sample must prove: Stays open flat on a desk for 60 seconds
Deliver to: Jakarta, Indonesia

Please fill in these lines and send them back:

200 pcs: $4.80
300 pcs: $4.10
500 pcs: $3.55
Smallest order: 200
Setup or plates, one time: 0
Shipping for 200 pcs: included
Production time: 14
Shipping time: 5
Price valid until: end of January
Price of one sample: 25 USD

Best regards,
Tom
Northline Print Ltd
`,
 want:{rows:[[200, 4.8], [300, 4.1], [500, 3.55]],extra:0,days:19,until:"2027-01-31"}},
{name:"4 Answers between the quoted lines",text:`Hi Ana, see my answers below.

On Mon, 21 Dec 2026 at 10:04, Paper Studio <hello@paper.example> wrote:
> Hello Northline Print,
>
> Could you quote this for us?
>
> Product: Dot-grid A5 sketchbook
> Please fill in these lines and send them back:
>
> 200 pcs: USD ____ each
4.80
> 300 pcs: USD ____ each
4.10
> 500 pcs: USD ____ each
3.55
> Smallest order: ____ pcs
100
> Setup or plates, one time: USD ____
60
> Shipping for 200 pcs: USD ____
95
> Production time: ____ days
14
> Shipping time: ____ days
5
`,
 want:{rows:[[200, 4.8], [300, 4.1], [500, 3.55]],extra:155,days:19}},
{name:"4 Answers inside the quoted lines",text:`Hi Ana, here you go.

On Mon, 21 Dec 2026 at 10:04, Paper Studio <hello@paper.example> wrote:
> 200 pcs: USD 4.80 each
> 300 pcs: USD 4.10 each
> 500 pcs: USD 3.55 each
> Smallest order: 100 pcs
> Setup or plates, one time: USD 60
> Shipping for 200 pcs: USD 95
> Production time: 14 days
> Shipping time: 5 days
`,
 want:{rows:[[200, 4.8], [300, 4.1], [500, 3.55]],extra:155,days:19}},
{name:"4 Answers in an Outlook original",text:`Hi Ana, we are open until 23 December. My answers are in your mail.
Tom

-----Original Message-----
From: Ana
Sent: 21 December 2026
To: Tom
Subject: Quote

200 pcs: USD 4.80 each
300 pcs: USD 4.10 each
Smallest order: 100 pcs
Setup or plates, one time: USD 0
Shipping for 200 pcs: USD 95
Production time: 14 days
Shipping time: 5 days
`,
 want:{rows:[[200, 4.8], [300, 4.1]],extra:95,days:19,until:null}},
// --- Costs that are named but not priced
{name:"4 Setup to be confirmed",text:`200 pcs: USD 4.80 each
Setup fee: TBC
Shipping: $95`,
 want:{rows:[[200, 4.8]],extra:null,notes:[/Setup is not in the price/i,/Shipping is USD 95/i]}},
{name:"4 Setup free above 1000",text:`200 pcs: USD 4.80 each. Free setup for orders over 1000 pcs. Shipping $95`,
 want:{rows:[[200, 4.8]],extra:null,notes:[/over 1000 pcs” has a condition/i]}},
{name:"4 Shipping: 5",text:`200 pcs: USD 4.80 each
Shipping: 5
Production: 14 days`,
 want:{rows:[[200, 4.8]],extra:null,days:14,notes:[/days or money/i]}},
{name:"4 Shipping for 200 included",text:`200 pcs: USD 4.80 each
Shipping for 200 pcs: included
Setup: 60`,
 want:{rows:[[200, 4.8]],extra:60}},
{name:"4 Shipping for 500 included",text:`200 pcs: USD 4.80 each
Shipping for 500 pcs: included`,
 want:{rows:[[200, 4.8]],extra:null}},
// --- Dates that are not the end of a price
{name:"4 Factory closed",text:`200 pcs: USD 4.80 each
Our factory is closed until 4 January 2027.`,
 want:{rows:[[200, 4.8]],until:null}},
{name:"4 Prices good until",text:`200 pcs: USD 4.80 each
These prices are good until 4 January 2027.`,
 want:{rows:[[200, 4.8]],until:"2027-01-04"}},
{name:"4 Prices ended",text:`200 pcs: USD 4.80 each
Valid until 30 November 2026`,
 want:{rows:[[200, 4.8]],until:"2026-11-30",notes:[/ended on 30 Nov 2026/i]}},
// --- Rupiah without the thousands
{name:"4 Rupiah too low",options:{"currency": "IDR", "price": 90000},text:`200 pcs: Rp 28
500 pcs: Rp 24
Ongkir: 75`,
 want:{currency:"IDR",rows:[[200, null], [500, null]],extra:null,notes:[/very low/i,/very low for rupiah/i]}},
{name:"4 Rupiah in ribu",options:{"currency": "IDR", "price": 90000},text:`200 pcs: 28rb
500 pcs: 24rb
Ongkir: 75rb`,
 want:{currency:"IDR",rows:[[200, 28000], [500, 24000]],extra:75000}},
// --- Other currencies, cents and quoted words
{name:"5 Yen or yuan sign",text:`200 pcs: ¥1,200 each, 500 pcs: ¥900 each. Lead time 10 days.`,
 want:{currency:"",rows:[],days:10,notes:[/in ¥\. Ask for them in USD/i]}},
{name:"5 Brazilian real",text:`200 pcs R$25 each
500 pcs R$19 each`,
 want:{currency:"",rows:[],notes:[/in BRL\./i]}},
{name:"5 Turkish lira sign",text:`200 pcs ₺120 each
500 pcs ₺90 each`,
 want:{currency:"",rows:[],notes:[/in TRY\./i]}},
{name:"5 Polish zloty",text:`200 pcs 18,50 zł each
500 pcs 14,00 zł each`,
 want:{currency:"",rows:[],notes:[/in PLN\./i]}},
{name:"5 Swedish code",text:`200 pcs SEK 48 each
500 pcs SEK 36 each`,
 want:{currency:"",rows:[],notes:[/in SEK\./i]}},
{name:"5 Currency named once",text:`All prices in PLN.
200 pcs 18.50
500 pcs 14.00`,
 want:{currency:"",rows:[],notes:[/in PLN\./i]}},
{name:"5 Foreign fee, own prices",text:`200 pcs USD 4.50 each. Delivery fee RMB 300.`,
 want:{currency:"USD",rows:[[200, 4.5]],extra:null,notes:[/RMB 300” is in RMB\. Convert it/i]}},
{name:"5 Dollar glued to the unit",text:`200 pcs$4.50
500 pcs$3.90`,
 want:{currency:"USD",rows:[[200, 4.5], [500, 3.9]],quiet:[/no currency/i]}},
{name:"5 Cents sign",text:`1000 stickers: 45¢ each
2500 stickers: 32¢ each`,
 want:{rows:[[1000, 0.45], [2500, 0.32]],currency:"USD"}},
{name:"5 Cents in words",text:`500 stickers $1.10 each, 1000 stickers 85 cents each`,
 want:{rows:[[500, 1.1], [1000, 0.85]],currency:"USD"}},
{name:"5 Dollar sign and cents",text:`1000 stickers at $0.45 cents each`,
 want:{rows:[[1000, 0.45]],currency:"USD"}},
{name:"5 Try is a verb",text:`We can try 500 pcs first at $3.90 each. 200 pcs $4.50 each`,
 want:{rows:[[200, 4.5], [500, 3.9]],currency:"USD"}},
{name:"5 Initials are not a currency",text:`200 pcs 4.50 each
500 pcs 3.90 each

Regards,
TL`,
 want:{rows:[[200, 4.5], [500, 3.9]],currency:"USD",notes:[/no currency/i]}},
{name:"5 A pen is a product",text:`Metal pen 500 pcs $1.10 each, 1000 pcs $0.85 each`,
 want:{rows:[[500, 1.1], [1000, 0.85]],currency:"USD"}},
{name:"5 Thanks is not a material",text:`Thanks for your inquiry! Prices for the A5 sketchbook, thread sewn:
200 pcs: USD 4.80 each`,
 want:{rows:[[200, 4.8]],currency:"USD",spec:"Prices for the A5 sketchbook, thread sewn"}},
{name:"5 Product line of another name",options:{"product": "Lay-flat sketchbook"},text:`Hello Ana,

Thanks for your request, see below.

Product: Dot-grid A5 sketchbook
Details: A5, 64 sheets, 140 gsm uncoated, lay-flat sewn
The sample must prove: Stays open flat on a desk for 60 seconds
Deliver to: Jakarta, Indonesia

Please fill in these lines and send them back:

200 pcs: USD 4.50 each

Best regards,
Tom
Northline Print Ltd
`,
 want:{rows:[[200, 4.5]],spec:"Dot-grid A5 sketchbook; A5, 64 sheets, 140 gsm uncoated, lay-flat sewn"}},
{name:"5 One sentence, two amounts",text:`200 pcs: USD 4.50 each
Setup is USD 45 and shipping is USD 60.
Production takes 14 days and shipping takes 5 days.`,
 want:{rows:[[200, 4.5]],extra:105,days:19,said:{"extra": "Setup is USD 45 and shipping is USD 60", "days": "Production takes 14 days and shipping takes 5 days"}}},
{name:"5 A paper company is not a paper",text:`Halo Kak,

200 pcs Rp 65.000/pcs
500 pcs Rp 58.000/pcs
HVS 100 gsm, jilid lem panas

CV Kertas Jaya`,
 want:{currency:"IDR",rows:[[200, 65000], [500, 58000]],vendor:"CV Kertas Jaya",spec:"HVS 100 gsm, jilid lem panas"}},
{name:"5 Offset printing stays a material",text:`200 pcs: USD 4.50 each
Offset printing, 140 gsm uncoated

Harbour Bindery Ltd`,
 want:{rows:[[200, 4.5]],vendor:"Harbour Bindery Ltd",spec:"Offset printing, 140 gsm uncoated"}},
{name:"5 A bureau, and two sentences in one line",text:`Harga total:
100 pcs = Rp 3.100.000
250 pcs = Rp 4.500.000
500 pcs = Rp 5.400.000
Ongkir Rp 150.000. Pengerjaan 10 hari.

Print Bureau`,
 want:{rows:[[100, 3100000], [250, 4500000], [500, 5400000]],whole:true,vendor:"Print Bureau",extra:150000,days:10,said:{"extra": "Ongkir Rp 150.000", "days": "Pengerjaan 10 hari"}}},
{name:"5 A print house",text:`200 pcs: USD 4.50 each
Production 14 days. Shipping USD 60 flat. No setup cost.

Hill Print House`,
 want:{rows:[[200, 4.5]],vendor:"Hill Print House",extra:60,days:14,said:{"days": "Production 14 days"}}},
{name:"6 Us chat",options:{"currency": "USD", "need": 100},text:`Hey! For the zine: 100 copies is $312 total, 250 is $468, 500 is $695. That's with the matte cover. We'd need a week and a half. Shipping would run you like $22.`,
 want:{rows:[[100, 312], [250, 468], [500, 695]],whole:true,currency:"USD",vendor:null,extra:22,days:11,until:null,spec:null}},
{name:"6 Patches",options:{"currency": "USD", "need": 100},text:`Woven patches, 2.5", iron-on back
50pcs $2.80 | 100pcs $1.90 | 200pcs $1.35 | 500pcs $0.88
No mold charge. Free DHL shipping.
Sample 7 days, bulk 12 days`,
 want:{rows:[[50, 2.8], [100, 1.9], [200, 1.35], [500, 0.88]],whole:false,currency:"USD",vendor:null,extra:0,days:12,until:null,spec:null}},
{name:"6 Agent",options:{"currency": "USD", "need": 300},text:`Dear Anna,
Pls find our quotation as below.
Product: Kraft mailer box, 220x160x60mm, E-flute, 1C print
Qty     Unit price (USD)
300     1.42
500     1.05
1000    0.78
Plate charge: USD 45
EXW Ningbo
Lead time 10-12 days
Payment T/T 50% deposit
B.rgds
Kevin Zhou
Ningbo Haoyu Packaging Co., Ltd.`,
 want:{rows:[[300, 1.42], [500, 1.05], [1000, 0.78]],whole:false,currency:"USD",vendor:"Ningbo Haoyu Packaging Co., Ltd",extra:null,days:12,until:null,spec:"Kraft mailer box, 220x160x60mm, E-flute, 1C print",notes:[/Shipping is not in the price/i]}},
{name:"6 Planner uk",options:{"currency": "GBP", "need": 250},text:`Hi Beth, lovely to hear from you.
Wiro bound planners, A5, 120pp on 100gsm uncoated:
250 off: £3.86 each
500 off: £2.94 each
Set up £35. Carriage £18.
Allow 10 working days from artwork approval.
Kind regards
Paul
Foxglove Print Ltd`,
 want:{rows:[[250, 3.86], [500, 2.94]],whole:false,currency:"GBP",vendor:"Foxglove Print Ltd",extra:53,days:14,until:null,spec:"Wiro bound planners, A5, 120pp on 100gsm uncoated"}},
{name:"6 Price drop",options:{"currency": "USD", "need": 200},text:`200 journals would be $1,150 (5.75 each). If you go up to 400 it's $1,980 (4.95 each). Add $65 for shipping. Ready in 18 business days.`,
 want:{rows:[[200, 5.75], [400, 4.95]],whole:false,currency:"USD",vendor:null,extra:65,days:26,until:null,spec:null}},
{name:"6 Indo mix",options:{"currency": "IDR", "need": 200},text:`Hi kak Anna, notebook custom hardcover A5 isi 100 lbr
qty 100 = 45k
qty 200 = 39k
qty 500 = 33k
setup 250k sekali
ongkir menyesuaikan
sample 1 pcs 150k (3 hari)
produksi 3 minggu`,
 want:{rows:[[100, 45000], [200, 39000], [500, 33000]],whole:false,currency:"IDR",vendor:null,extra:null,days:21,until:null}},
{name:"6 Soap",options:{"currency": "USD", "need": 240},text:`Hi! Private label soap bars (100g)
Min order 240 bars
240 bars - $2.95/bar
480 bars - $2.60/bar
Label design fee $80 (once)
Flat-rate shipping $32
Made to order, about 4 weeks`,
 want:{rows:[[240, 2.95], [480, 2.6]],whole:false,currency:"USD",vendor:null,extra:112,days:28,until:null,spec:null}},
{name:"6 One price",options:{"currency": "USD", "need": 150},text:`Sure, 150 copies at $7.20 per copy. That includes setup and shipping. It'll take 3 weeks.`,
 want:{rows:[[150, 7.2]],whole:false,currency:"USD",vendor:null,extra:0,days:21,until:null,spec:null}},
{name:"6 Total list",options:{"currency": "USD", "need": 200},text:`Total incl. shipping:
100 = $540
200 = $890
300 = $1,215
Turnaround 2-3 wks`,
 want:{rows:[[100, 540], [200, 890], [300, 1215]],whole:true,currency:"USD",vendor:null,extra:0,days:21,until:null,spec:null}},
{name:"6 Sticker sheet",options:{"currency": "USD", "need": 100},text:`A6 sticker sheets, kiss cut
100 sheets - $1.10 each
250 sheets - $0.82 each
500 sheets - $0.61 each
Shipping $12. 5 business days.`,
 want:{rows:[[100, 1.1], [250, 0.82], [500, 0.61]],whole:false,currency:"USD",vendor:null,extra:12,days:7,until:null,spec:"A6 sticker sheets, kiss cut"}},
{name:"6 Tshirt",options:{"currency": "USD", "need": 48},text:`Gildan 5000 tee, 1 color front
24-47: $11.25
48-71: $9.80
72-143: $8.60
144+: $7.45
Screens: $20 each, 1 screen
UPS ground $26
In hands 2 weeks after art approval`,
 want:{rows:[[24, 11.25], [48, 9.8], [72, 8.6], [144, 7.45]],whole:false,currency:"USD",vendor:null,extra:null,days:14,until:null,spec:null,notes:[/charged for each screen/i]}},
{name:"6 Quote pdf",options:{"currency": "USD", "need": 300},text:`QUOTATION
Quote No: Q-2026-1187
Date: 18 December 2026
Valid for: 45 days
To: Studio Maya
Item  Description  Qty  Unit Price  Amount
1  Softcover sketchbook A5  300  USD 3.45  USD 1,035.00
2  Softcover sketchbook A5  500  USD 2.95  USD 1,475.00
Tooling USD 90.00
Freight USD 110.00
Delivery 25 days
Riverbend Bindery Inc.`,
 want:{rows:[[300, 3.45], [500, 2.95]],whole:false,currency:"USD",vendor:"Riverbend Bindery Inc",extra:200,days:25,until:"2027-02-01",spec:"Softcover sketchbook A5"}},
{name:"6 French mix",options:{"currency": "EUR", "need": 300},text:`Hello, for 300 copies the price is 2.40€ per copy, for 600 copies 1.95€ per copy. Transport 45€. Delay: 15 days. Imprimerie Dubois`,
 want:{rows:[[300, 2.4], [600, 1.95]],whole:false,currency:"EUR",vendor:null,extra:45,days:15,until:null,spec:null}},
{name:"6 Counter",options:{"currency": "USD", "need": 300},text:`We normally start at 500 pcs but can do 300 for you.
300 pcs $4.10, 500 pcs $3.30.
Tool $70, ship $95, 30 days.`,
 want:{rows:[[300, 4.1], [500, 3.3]],whole:false,currency:"USD",vendor:null,extra:165,days:30,until:null,spec:null}},
{name:"6 Idr juta",options:{"currency": "IDR", "need": 300},text:`Untuk 300 pcs totalnya 7,5jt kak, kalau 500 pcs 11jt.
Udah sama packing, belum ongkir.
Pengerjaan sekitar 2 mingguan`,
 want:{rows:[[300, 7500000], [500, 11000000]],whole:true,currency:"IDR",vendor:null,extra:null,days:14,until:null,spec:null}},
{name:"6 Myr chat",options:{"currency": "MYR", "need": 200},text:`Hi dear, 200pcs notebook RM 11.90/pc, 400pcs RM 9.70/pc. Setup free. Postage RM 18. Around 2-3 weeks ya. Thanks, Siti (KL Print House)`,
 want:{rows:[[200, 11.9], [400, 9.7]],whole:false,currency:"MYR",vendor:"KL Print House",extra:18,days:21,until:null,spec:null}},
{name:"6 Aud formal",options:{"currency": "AUD", "need": 250},text:`Thanks for your enquiry, please see pricing below (ex GST):
250 x A5 notebooks: $1,325.00
500 x A5 notebooks: $1,890.00
1000 x A5 notebooks: $2,760.00
Freight to Melbourne: $48.00
Lead time: 15 working days from approval of proof
Pricing valid for 14 days`,
 want:{rows:[[250, 1325], [500, 1890], [1000, 2760]],whole:true,currency:"AUD",vendor:null,extra:48,days:21,until:"2027-01-05",spec:null}},
{name:"6 No price",options:{"currency": "USD", "need": 200},text:`Hi Maya, yes we can make these. Can you send the artwork and tell me how many colours? Our minimum is 200.`,
 want:{rows:[],vendor:null,extra:null,days:null,until:null,spec:null,notes:[/no price.*smallest order is 200/i]}},
{name:"7 Notebook thread",options:{"currency": "USD", "need": 250},text:`Hi Rara!
So for 250 notebooks we'd be at 4.35 each, or 3.70 each if you go for 500.
One-off plate fee is 55 dollars. Tracked shipping to you is about 28.
We need 15 working days after you say go.
Speak soon,
Hannah @ Little Fold Press`,
 want:{rows:[[250, 4.35], [500, 3.7]],whole:false,currency:"USD",vendor:"Little Fold Press",extra:83,days:21,until:null,spec:null}},
{name:"7 Excel paste",options:{"currency": "USD", "need": 300},text:`MOQ	Unit price (USD)	Tooling	Lead time
300	2.45	60	18 days
1000	1.60	60	22 days
3000	1.12	60	30 days`,
 want:{rows:[[300, 2.45], [1000, 1.6], [3000, 1.12]],whole:false,currency:"USD",vendor:null,extra:null,days:30,until:null,spec:null}},
{name:"7 Wa voice",options:{"currency": "IDR", "need": 100},text:`Halo kak, untuk goodie bag blacu sablon 1 warna ukuran 30x40:
100 pcs @13.500
300 pcs @11.000
500 pcs @9.750
Biaya film 75.000
Ongkir ke Batam 120.000
Pengerjaan 10-14 hari kerja setelah DP
Terima kasih, Konveksi Maju Jaya`,
 want:{rows:[[100, 13500], [300, 11000], [500, 9750]],whole:false,currency:"IDR",vendor:"Konveksi Maju Jaya",extra:195000,days:20,until:null,spec:"goodie bag blacu sablon 1 warna ukuran 30x40"}},
{name:"7 Calendar uk",options:{"currency": "GBP", "need": 200},text:`Desk calendars, 28pp self cover, wiro bound at head
Qty 100: £412
Qty 200: £538
Qty 400: £790
Prices exclude VAT. Delivery to one UK address included.
Turnaround is 7 to 10 working days once files are signed off.
This quote is valid until 31 January 2027.`,
 want:{rows:[[100, 412], [200, 538], [400, 790]],whole:true,currency:"GBP",vendor:null,extra:0,days:14,until:"2027-01-31",spec:"Desk calendars, 28pp self cover, wiro bound at head"}},
{name:"7 Candle labels",options:{"currency": "USD", "need": 1000},text:`Kraft labels 60 x 40 mm, matte
1 roll = 500 labels
2 rolls $46, 4 rolls $78, 10 rolls $160
Free shipping over $100, otherwise $9`,
 want:{rows:[[1000, 46], [2000, 78], [5000, 160]],whole:true,currency:"USD",vendor:null,extra:null,days:null,until:null,spec:"Kraft labels 60 x 40 mm, matte",notes:[/condition/i]}},
{name:"7 Short sms",options:{"currency": "USD", "need": 300},text:`300 = 2.90 ea, 600 = 2.35 ea, set up 40, post 25, 3 wks`,
 want:{rows:[[300, 2.9], [600, 2.35]],whole:false,currency:"USD",vendor:null,extra:65,days:21,until:null,spec:null}},
{name:"7 Two products",options:{"currency": "USD", "need": 100},text:`Hi, here you go:
Tote bag, natural canvas, 1 colour: 100 pcs $3.90, 300 pcs $3.10
Tote bag, black canvas, 1 colour: 100 pcs $4.60, 300 pcs $3.75
Screen $25. Shipping $40.`,
 want:{rows:[],vendor:null,extra:65,days:null,until:null,notes:[/more than one price for 100/i]}},
{name:"7 Question first",options:{"currency": "USD", "need": 300},text:`Thanks for reaching out! Before I quote, is the cover printed on both sides? If it's one side it will be around $3 at 300 units. If both sides, closer to $3.60.`,
 want:{rows:[[300, 3]],whole:false,currency:"USD",vendor:null,extra:null,days:null,until:null,spec:null,notes:[/read as the price for one/i]}},
{name:"7 German",options:{"currency": "EUR", "need": 300},text:`Hallo Frau Lee,
300 Stück: 3,85 € pro Stück
500 Stück: 3,10 € pro Stück
Einrichtung: 45,00 €
Versand: 32,00 €
Lieferzeit: ca. 3 Wochen`,
 want:{rows:[[300, 3.85], [500, 3.1]],whole:false,currency:"EUR",vendor:null,extra:null,days:null,until:null,spec:null,notes:[/Not used/i]}},
{name:"7 Alibaba",options:{"currency": "USD", "need": 200},text:`Dear friend, glad to hear from you.
1. MOQ: 200 pcs
2. Price: 200-499 pcs USD 1.98/pc; 500-999 pcs USD 1.55/pc; >=1000 pcs USD 1.22/pc
3. Sample: USD 40, refundable, 5-7 days
4. Mass production: 15-20 days
5. Shipping by air to Singapore: USD 86 for 200 pcs
6. Payment: 30% deposit, 70% before shipment
Best wishes, Coco`,
 want:{rows:[[200, 1.98], [500, 1.55], [1000, 1.22]],whole:false,currency:"USD",vendor:null,extra:86,days:20,until:null,spec:null}},
{name:"7 Total with split",options:{"currency": "USD", "need": 150},text:`For 150 zines the total comes to $435.50 including $48 for shipping. Reprints are cheaper: 150 more would be $310.`,
 want:{rows:[],vendor:null,extra:0,days:null,until:null,spec:null,notes:[/more than one price for 150/i]}},
{name:"7 Singapore pte",options:{"currency": "SGD", "need": 100},text:`Hi there
Our quote for A5 PU notebook, 192 pages, debossed logo:
100 pcs - S$9.80/pc
300 pcs - S$7.20/pc
500 pcs - S$6.10/pc
Mould: S$90 one-time
Delivery: free to 1 location
Lead time: 3 weeks from artwork confirmation
Quotation valid 30 days
Regards
Jason Tan
Inkwell Gifts Pte Ltd`,
 want:{rows:[[100, 9.8], [300, 7.2], [500, 6.1]],whole:false,currency:"SGD",vendor:"Inkwell Gifts Pte Ltd",extra:90,days:21,until:"2027-01-21",spec:"A5 PU notebook, 192 pages, debossed logo"}},
{name:"7 Kids book",options:{"currency": "USD", "need": 500},text:`A hardcover picture book, 32 pages + cover, 8.5" x 8.5".
Min 500 books. 500 = $6.15, 1000 = $4.02, 2000 = $2.87 each.
Sea freight 30-35 days, $380. Proofs $95.
Printing takes 25 days.`,
 want:{rows:[[500, 6.15], [1000, 4.02], [2000, 2.87]],whole:false,currency:"USD",vendor:null,extra:380,days:60,until:null,spec:"A hardcover picture book, 32 pages + cover, 8.5\" x 8.5\""}},
{name:"7 Rupiah total",options:{"currency": "IDR", "need": 1000},text:`Untuk 1000 pcs brosur A5 art paper 150gsm full color 2 sisi: Rp 850.000
2000 pcs: Rp 1.350.000
Sudah termasuk ongkir Jabodetabek. Jadi 3-4 hari kerja.`,
 want:{rows:[[1000, 850000], [2000, 1350000]],whole:true,currency:"IDR",vendor:null,extra:0,days:6,until:null,spec:null}},
{name:"7 Polite no",options:{"currency": "USD", "need": 300},text:`Hi, thank you for your message. We are closed from 24 December to 3 January. We will send the quotation on 5 January. Our minimum is usually 500 copies.`,
 want:{rows:[],vendor:null,extra:null,days:null,until:null,spec:null,notes:[/no price.*smallest order is 500/i]}},
{name:"7 Caps",options:{"currency": "USD", "need": 300},text:`300 HOODIES, 1 COLOR PRINT, $18.50 PER HOODIE. 500 HOODIES $16.75 PER HOODIE. SHIPPING $210 GROUND. 12-15 BUSINESS DAYS AFTER DEPOSIT.`,
 want:{rows:[[300, 18.5], [500, 16.75]],whole:false,currency:"USD",vendor:null,extra:210,days:21,until:null,spec:null}},
{name:"8 Mail thread",options:{"currency": "USD", "need": 300},text:`Hi Mei,

Here's what I can do on the planners:

150: $6.10
300: $4.45
600: $3.60

Those are per planner and include the ribbon. There's a $55 die charge the first time you order. UPS to Portland is roughly $42.

We're about 3-4 weeks out right now.

Dana
Cedar & Quill Bindery`,
 want:{rows:[[150, 6.1], [300, 4.45], [600, 3.6]],whole:false,currency:"USD",vendor:"Cedar & Quill Bindery",extra:97,days:28,until:null,spec:null}},
{name:"8 One liner id",options:{"currency": "IDR", "need": 100},text:`Bisa kak, min 100pcs, 100pcs 28rb/pcs, 300pcs 24rb/pcs, ongkir 85rb, 2 minggu jadi`,
 want:{rows:[[100, 28000], [300, 24000]],whole:false,currency:"IDR",vendor:null,extra:85000,days:14,until:null,spec:null}},
{name:"8 Pdf totals",options:{"currency": "USD", "need": 200},text:`Description Qty Unit Total
Perfect bound book 148x210 200 $4.86 $972.00
Perfect bound book 148x210 400 $3.52 $1,408.00
Setup $0.00
Shipping $64.00
Production time: 12 business days`,
 want:{rows:[[200, 4.86], [400, 3.52]],whole:false,currency:"USD",vendor:null,extra:64,days:17,until:null,spec:"Perfect bound book"}},
{name:"8 Polite range",options:{"currency": "USD", "need": 500},text:`Thank you for your inquiry. For 500 tote bags the unit price would be between USD 2.10 and USD 2.40 depending on the print size. We can confirm when we see the artwork.`,
 want:{rows:[],vendor:null,extra:null,days:null,until:null,spec:null,notes:[/read in more than one way/i]}},
{name:"8 Ready stock",options:{"currency": "USD", "need": 100},text:`Yes we have it. A5 dotted notebook ready stock USD 3.20/pc for 100pcs, USD 2.90/pc above 300pcs. Logo print add USD 0.35/pc, logo mold USD 60. Air shipping USD 78, 6-9 days. Logo production 7 days.`,
 want:{rows:[[100, 3.2], [301, 2.9]],whole:false,currency:"USD",vendor:null,extra:138,days:16,until:null,notes:[/extra option/i]}},
{name:"8 Per 100",options:{"currency": "GBP", "need": 250},text:`Business cards, 350gsm matt laminated, both sides
£22 per 100
£34 per 250
£49 per 500
Delivery £6.50, 4 working days`,
 want:{rows:[[100, 22], [250, 34], [500, 49]],whole:true,currency:"GBP",vendor:null,extra:6.5,days:6,until:null,spec:"Business cards, 350gsm matt laminated, both sides"}},
{name:"8 Sheet spec",options:{"currency": "USD", "need": 300},text:`Zine A5 24pp, 300 copies = 1.95/ea. 500 copies = 1.48/ea. Cover 250gsm, inside 120gsm. Ships free over 250 copies. 8 days.`,
 want:{rows:[[300, 1.95], [500, 1.48]],whole:false,currency:"USD",vendor:null,extra:null,days:8,until:null,notes:[/Ships free over 250 copies.*condition/i]}},
{name:"8 Deposit only",options:{"currency": "USD", "need": 400},text:`Total for 400 pcs is USD 1,360. 50% deposit USD 680 to start, balance USD 680 before shipping. Shipping USD 120. 25 days.`,
 want:{rows:[[400, 1360]],whole:true,currency:"USD",vendor:null,extra:120,days:25,until:null,spec:null}},
{name:"8 Rm mixed",options:{"currency": "MYR", "need": 50},text:`Tee cotton 24s, silkscreen 1 colour front
30-49pcs RM19
50-99pcs RM17
100pcs+ RM14.50
Block fee RM60/colour
Self pickup Kepong or Lalamove at cost
10 working days`,
 want:{rows:[[30, 19], [50, 17], [100, 14.5]],whole:false,currency:"MYR",vendor:null,extra:null,days:14,until:null,spec:"Tee cotton 24s, silkscreen 1 colour front",notes:[/charged per colour/i,/does not say what shipping costs/i]}},
{name:"8 Two dates",options:{"currency": "USD", "need": 250},text:`Estimate EST-0442, 12/18/2026. 250 units @ $5.05, 500 units @ $3.95. Plates $75, freight $60. Good for 30 days. Ships in 3 weeks.`,
 want:{rows:[[250, 5.05], [500, 3.95]],whole:false,currency:"USD",vendor:null,extra:135,days:21,until:"2027-01-21",spec:null}},
{name:"A shipping price behind the lead time",options:{"currency": "SGD", "need": 300},text:`Hello, here is our offer:
Quantity
150
300
1500
Unit price
SGD 12.68
SGD 10.51
SGD 8.15
Lead time: 11 days. Shipping SGD 51.
Carton size 40x30x25cm, 20 pcs per carton`,
 want:{rows:[[150, 12.68], [300, 10.51], [1500, 8.15]],whole:false,currency:"SGD",vendor:null,extra:51,days:11,until:null}},
{name:"Good morning is not the product",text:`Good morning, here is our offer for softcover books, 96 pages, matt lamination
500 pcs USD 2.10 each
Shipping USD 80
Lead time 12 days`,
 want:{rows:[[500, 2.1]],whole:false,extra:80,days:12,spec:"softcover books, 96 pages, matt lamination"}},
{name:"Two greetings in one line",text:`Hi Tom, good morning! Here is our quote for A5 notebooks, sewn, 120 gsm paper:
300 pcs: $3.40
freight $60`,
 want:{rows:[[300, 3.4]],whole:false,extra:60,spec:"A5 notebooks, sewn, 120 gsm paper",notes:[/read as the price for one/i]}},
{name:"Selamat pagi is not the product",text:`Selamat pagi kak, berikut penawaran untuk buku softcover A5, 120 gsm, laminasi doff
500 pcs Rp 18.500/pcs
Ongkir Rp 150.000
Pengerjaan 10 hari kerja`,
 want:{rows:[[500, 18500]],currency:"IDR",extra:150000,days:14,spec:"buku softcover A5, 120 gsm, laminasi doff"}},
{name:"One small price for 300",options:{"price": 0},text:`300 pcs: $3.40
freight $60`,
 want:{rows:[[300, 3.4]],whole:false,extra:60,notes:[/read as the price for one/i]}},
{name:"A small price above the selling price",options:{"price": 2},text:`300 pcs: $3.40
freight $60`,
 want:{rows:[[300, 3.4]],whole:false,extra:60,notes:[/read as the price for one/i]}},
{name:"One larger price stays a question",options:{"price": 0},text:`100 pcs: $15`,
 want:{rows:[[100, null]],notes:[/for one or for all/i]}},
{name:"Cheap labels in rupiah stay a question",options:{"price": 0},text:`100 pcs Rp 35.000`,
 want:{currency:"IDR",rows:[[100, null]],notes:[/for one or for all/i]}},
{name:"Three pieces stay a question",options:{"price": 0},text:`3 pcs $4`,
 want:{rows:[[3, null]],notes:[/for one or for all/i]}},
{name:"One Indonesian word is enough",options:{"price": 0},text:`300 pcs 21.000, ongkir 120.000`,
 want:{currency:"IDR",rows:[[300, 21000]],extra:120000}},
{name:"Malay shipping",options:{"price": 0},text:`300 pcs RM 4.20
penghantaran RM 60
siap dalam 14 hari`,
 want:{currency:"MYR",rows:[[300, 4.2]],extra:60,days:14}},
{name:"The product's own name and more is the material",options:{"price": 12, "product": "Lay-flat sketchbook"},text:`Hi, for the Lay-flat sketchbook A5, 120 gsm, sewn:
300 pcs $3.60 each
Tom, North Press`,
 want:{rows:[[300, 3.6]],spec:"Lay-flat sketchbook A5, 120 gsm, sewn",vendor:"North Press"}},
{name:"A message that only repeats the product's name",options:{"price": 12, "product": "Lay-flat sketchbook"},text:`Hi, for the Lay-flat sketchbook:
300 pcs $3.60 each
Tom, North Press`,
 want:{rows:[[300, 3.6]],spec:"Lay-flat sketchbook"}},
{name:"Signed: Harbour Print behind a person",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Regards, Mira - Harbour Print`,
 want:{rows:[[200, 2.9]],vendor:"Harbour Print"}},
{name:"Signed: Harbour Print two lines below",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Regards,
Mira
Harbour Print`,
 want:{rows:[[200, 2.9]],vendor:"Harbour Print"}},
{name:"Signed: Best regards, then Harbour Print",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Best regards
Harbour Print`,
 want:{rows:[[200, 2.9]],vendor:"Harbour Print"}},
{name:"Signed: in brackets",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Best, Mira (Harbour Print)`,
 want:{rows:[[200, 2.9]],vendor:"Harbour Print"}},
{name:"Signed: from Harbour Print",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Thanks! Mira from Harbour Print`,
 want:{rows:[[200, 2.9]],vendor:"Harbour Print"}},
{name:"Signed: with a comma only",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Mira, Harbour Print`,
 want:{rows:[[200, 2.9]],vendor:"Harbour Print"}},
{name:"Extras of a shirt printer are not a name",text:`100 pcs $6.20
Extras:
Sleeve Print
Neck Label, Back Print
Screen Print
Thanks,
Mira`,
 want:{rows:[[100, 6.2]],vendor:null}},
{name:"A print method after the thanks is not a name",text:`300 pcs $3.40
Thanks!
Digital Print, full colour`,
 want:{rows:[[300, 3.4]],vendor:null}},
{name:"Signed: Sdn Bhd with a place in brackets",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Regards,
Mira
Harbour Printing (M) Sdn Bhd`,
 want:{rows:[[200, 2.9]],vendor:"Harbour Printing (M) Sdn Bhd"}},
{name:"Signed: Pte Ltd on one line",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Best regards, Mira Tan - Harbour Print (S) Pte Ltd`,
 want:{rows:[[200, 2.9]],vendor:"Harbour Print (S) Pte Ltd"}},
{name:"Signed: a year behind the name",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Regards,
Mira
Harbour Print (est. 1998)`,
 want:{rows:[[200, 2.9]],vendor:"Harbour Print"}},
{name:"Signed: a phone number behind the name",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Regards, Mira | Harbour Print | +62 812 0000 0000`,
 want:{rows:[[200, 2.9]],vendor:"Harbour Print"}},
{name:"Signed: a web address behind the name",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Thanks, Mira - Harbour Press, www.harbour.example`,
 want:{rows:[[200, 2.9]],vendor:"Harbour Press"}},
{name:"Signed: in capitals",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
REGARDS,
MIRA
HARBOUR PRINT`,
 want:{rows:[[200, 2.9]],vendor:"HARBOUR PRINT"}},
{name:"Signed: a department behind the name",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Thanks,
Harbour Press (Sales)`,
 want:{rows:[[200, 2.9]],vendor:"Harbour Press"}},
{name:"Signed: a name alone on the last line",text:`Halo kak, untuk buku catatan A5, 100 gsm:
500 pcs USD 4.35 per pcs
1000 pcs USD 3.85 per pcs
Biaya setup USD 85, ongkir USD 110.
Paper Kiln`,
 want:{rows:[[500, 4.35], [1000, 3.85]],vendor:"Paper Kiln",extra:195,spec:"buku catatan A5, 100 gsm"}},
{name:"Signed: a name of everyday words",text:`Hello! For your planner:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.

Fold House`,
 want:{rows:[[200, 2.9]],vendor:"Fold House"}},
{name:"Print words alone on the last line are not a name",text:`Hello! For your planner:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Soft Cover`,
 want:{rows:[[200, 2.9]],vendor:null,spec:"Soft Cover"}},
{name:"Thanks alone on the last line are not a name",text:`Halo kak, untuk buku:
200 pcs USD 2.90 per pcs
Biaya setup USD 35, ongkir USD 45.
Terima Kasih`,
 want:{rows:[[200, 2.9]],vendor:null}},
{name:"A closing line in capitals is not a name",text:`Hello! For your planner:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Prices Valid Until Friday`,
 want:{rows:[[200, 2.9]],vendor:null}},
{name:"A print method with a side in brackets is not a name",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Thanks,
Mira
Digital Print (front)
Sleeve Print (one colour)`,
 want:{rows:[[200, 2.9]],vendor:null}},
{name:"Limited in a sentence is not a name",text:`Hello, for your pocket notebook:
200 pcs $2.90 each
Setup 35, freight 45. Lead time 16 days.
Time on the press is (very) limited, please confirm this week.
Thanks, Mira`,
 want:{rows:[[200, 2.9]],vendor:null}},
{name:'Two costs side by side are quoted as they stand',text:`Hi! Thanks for asking.
For the A5 sketchbook, 120 gsm, sewn:
300 pcs $3.60 each
500 pcs $3.20
Setup 40, freight 50.
Tom, North Press`,
 want:{extra:90,said:{extra:'Setup 40, freight 50'}}},
{name:'Two costs on two lines get their own quotation marks',text:`300 pcs $3.60 each
Setup: $40
Freight: $50`,
 want:{extra:90,said:{extra:'Setup: $40”, “Freight: $50'}}},
{name:'Dua biaya disambung dengan dan',options:{currency:'IDR',price:60000},text:`300 pcs Rp 15.000
Plat Rp 150.000 dan ongkir Rp 80.000`,
 want:{currency:'IDR',extra:230000,said:{extra:'Plat Rp 150.000 dan ongkir Rp 80.000'}}},

];

const quotes=require(require('path').resolve(process.argv[2]));
const only=process.argv[3];
let failed=0;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
for(const {name,text,options,want} of cases){
  if(only&&!name.toLowerCase().includes(only.toLowerCase()))continue;
  const problems=[];
  let got;
  try{got=quotes.read(text,{...base,...options});}
  catch(error){failed++;console.log(`FAIL ${name}\n  ${error.stack.split('\n').slice(0,4).join('\n  ')}`);continue;}
  const value=key=>got[key]&&typeof got[key]==='object'&&'value' in got[key]?got[key].value:got[key];
  for(const [key,expected] of Object.entries(want)){
    if(key==='notes'){
      for(const pattern of expected)if(!got.notes.some(note=>pattern.test(note)))problems.push(`no note like ${pattern}`);
    }else if(key==='quiet'){
      for(const pattern of expected)if(got.notes.some(note=>pattern.test(note)))problems.push(`a note like ${pattern}`);
    }else if(key==='said'){
      for(const [part,words] of Object.entries(expected))if((got[part]||{}).from!==words)problems.push(`${part} says ${JSON.stringify((got[part]||{}).from)} instead of ${JSON.stringify(words)}`);
    }else if(key==='rows'){
      const rows=got.rows.map(row=>[row.min,row.price]);
      if(!same(rows,expected))problems.push(`rows ${JSON.stringify(rows)} instead of ${JSON.stringify(expected)}`);
    }else if(expected instanceof RegExp){
      if(!expected.test(value(key)||''))problems.push(`${key} ${JSON.stringify(value(key))} instead of ${expected}`);
    }else if(!same(value(key),expected))problems.push(`${key} ${JSON.stringify(value(key))} instead of ${JSON.stringify(expected)}`);
  }
  // Every word and number shown in quotation marks must stand in the message.
  const squeezed=(text.match(/[\p{L}\p{N}]+/gu)||[]).join('').toLowerCase();
  for(const [part,found] of [...got.rows.map((row,i)=>[`row ${i+1}`,row]),...['extra','days','until','reference','ref','vendor'].map(key=>[key,got[key]])]){
    if(!found||!found.from)continue;
    const strange=(found.from.match(/[\p{L}\p{N}]+/gu)||[]).filter(word=>!squeezed.includes(word.toLowerCase()));
    if(strange.length)problems.push(`${part} quotes words that are not in the message: ${strange.join(', ')}`);
  }
  // Whatever is filled in must also be accepted by the form.
  const complete=got.rows.length&&got.rows.every(row=>row.min&&row.price);
  if(complete){
    try{
      const offer=quotes.priceLines(got.rows,got.whole);
      if(!quotes.validPrices(offer))problems.push('the form would refuse these prices');
    }catch(error){problems.push(`the form says: ${error.message}`);}
  }
  if(problems.length||only){
    if(problems.length)failed++;
    console.log(`${problems.length?'FAIL':'ok'} ${name}\n  ${problems.join('\n  ')}`);
    if(only||process.argv.includes('--notes'))console.log('  '+JSON.stringify(got,null,1).replace(/\n */g,' '));
    else console.log(`  notes: ${got.notes.join(' | ')}`);
  }
}
console.log(`${cases.length} messages, ${failed} wrong`);
process.exitCode=failed?1:0;
