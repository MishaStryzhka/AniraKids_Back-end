const assert=require('node:assert/strict');
const {Types}=require('mongoose');
const {validateReservationRequestBody}=require('../build/v2/schemas/reservation.schema');
const {hashReservationFingerprint}=require('../build/v2/utils/idempotency');
const {toPublicReservationResponse}=require('../build/v2/http/reservation-response');
const {ReservationV2Model}=require('../build/v2/models/reservation-v2.model');
const point={id:'B10103',name:'Praha 10',address:'Černokostelecká 2020/20, Praha',zip:'10030'};
const body={productId:new Types.ObjectId().toString(),variantId:new Types.ObjectId().toString(),rentalMode:'external',startDate:'2030-10-10',endDate:'2030-10-12',customer:{firstName:'Jana',lastName:'Test',email:'test@example.test',phone:'+420777123456'}};
const delivery={...body,fulfillmentMethod:'balikovna',balikovnaPoint:point};
assert.ok(validateReservationRequestBody(body).value);
assert.ok(validateReservationRequestBody(delivery).value);
for(const bad of [{...delivery,rentalMode:'studio'},{...delivery,balikovnaPoint:undefined},{...delivery,fulfillmentMethod:'pickup'},{...delivery,balikovnaPoint:{...point,zip:'100 30'}},{...delivery,balikovnaPoint:{...point,id:'<script>'}},{...delivery,shippingPrice:0}]) assert.ok(validateReservationRequestBody(bad).errorMessage);
assert.equal(hashReservationFingerprint(body),hashReservationFingerprint({...body,fulfillmentMethod:'pickup'}),'legacy pickup retries remain compatible');
assert.notEqual(hashReservationFingerprint(body),hashReservationFingerprint(delivery));
assert.notEqual(hashReservationFingerprint(delivery),hashReservationFingerprint({...delivery,balikovnaPoint:{...point,id:'456'}}));
const record=new ReservationV2Model({reservationNumber:'AK-2030-ABC123',rentalMode:'external',expiresAt:new Date('2030-10-09'),startDate:new Date('2030-10-10'),endDate:new Date('2030-10-12'),customerSnapshot:body.customer,items:[{productId:body.productId,variantId:body.variantId,inventoryItemId:new Types.ObjectId(),productNameSnapshot:'Test',sizeSnapshot:'98',rentalPriceSnapshot:800,depositSnapshot:2000}],subtotal:800,deposit:2000,totalDue:2800,fulfillmentMethod:'balikovna',balikovnaPoint:point});
assert.equal(record.validateSync(),undefined);
assert.deepEqual(record.toObject().balikovnaPoint,point);
assert.deepEqual(toPublicReservationResponse(record.toObject()).reservation.balikovnaPoint,point);
assert.equal(toPublicReservationResponse(record.toObject()).reservation.totalDue,2800);
console.log('Delivery validation, schema storage, public response and retry fingerprint checks passed');

const {invoiceEmail}=require('../helpers/invoiceEmail');
const email=invoiceEmail({sourceType:'reservation',sourceNumber:'AK-2030-ABC123',number:'F1',snapshot:{paid:200,balance:600,buyer:{name:'Test',email:'test@example.test'}}},null,{status:'confirmed',fulfillmentMethod:'balikovna',balikovnaPoint:{...point,name:'<script>alert(1)</script>'}},'Převod');
assert.ok(email.text.includes('PSČ Balíkovny: 10030'));
assert.ok(!email.html.includes('<script>'));

// Return delivery includes cleaning on arrival; pickup retains its cleaning day.
const {occupiedRentalRange}=require('../build/v2/utils/rental-policy');
const {rangesOverlapInclusive}=require('../build/v2/utils/availability');
const date=s=>new Date(s+'T00:00:00.000Z');
for(const method of ['balikovna','balikovna_address']) {
  const range=occupiedRentalRange(date('2026-11-12'),date('2026-11-15'),'external',method);
  assert.equal(range.occupiedStartDate.toISOString().slice(0,10),'2026-11-10');
  assert.equal(range.occupiedEndDate.toISOString().slice(0,10),'2026-11-18','weekend and Nov 17 holiday skipped; cleaning on arrival');
  assert.equal(rangesOverlapInclusive(range.occupiedStartDate,range.occupiedEndDate,date('2026-11-19'),date('2026-11-25')),false);
  assert.equal(rangesOverlapInclusive(range.occupiedStartDate,range.occupiedEndDate,date('2026-11-18'),date('2026-11-18')),true,'arrival day cannot be booked again');
  assert.equal(occupiedRentalRange(date('2026-11-23'),date('2026-11-23'),'external',method).occupiedEndDate.toISOString().slice(0,10),'2026-11-25');
}
assert.equal(occupiedRentalRange(date('2026-11-15'),date('2026-11-15'),'external','pickup').occupiedEndDate.toISOString().slice(0,10),'2026-11-16');
assert.equal(occupiedRentalRange(date('2026-11-15'),date('2026-11-15'),'studio','pickup').occupiedEndDate.toISOString().slice(0,10),'2026-11-15');
console.log('Return-day cleaning and overlap boundary checks passed');

async function checkDeliveryPaymentPolicy(){
 const {publicPaymentSummary}=require('../build/v2/services/payment.service');
 const {reportReservationPayment}=require('../build/v2/services/reservation-payment-report.service');
 const {cardAmounts}=require('../build/v2/services/revolut.service');
 const pickup={...record.toObject(),fulfillmentMethod:'pickup',shippingPrice:0,status:'pending',expiresAt:new Date(Date.now()+600000),advanceRequired:200,subtotal:1000,paymentStatus:'unpaid'};
 assert.deepEqual(cardAmounts(pickup,'rental'),{amount:1000,rentalAmount:1000,depositAmount:0});
 assert.equal(cardAmounts(pickup,'advance').amount,200);
 assert.equal(cardAmounts(pickup,'full').amount,3000);
 assert.equal(publicPaymentSummary(pickup).rentalPaymentInstructions.amount,1000);
 assert.equal(publicPaymentSummary({...pickup,paymentOptions:{qrEnabled:false}}).rentalPaymentInstructions,null);
 const partial={...pickup,status:'confirmed',paymentEntries:[{type:'advance_received',amount:200,recordedAt:new Date()}]};
 assert.equal(cardAmounts(partial,'rental').amount,800);
 for(const change of [{deposit:0},{subtotal:200},{status:'cancelled'},{expiresAt:new Date(0)}]){
   assert.equal(publicPaymentSummary({...pickup,...change}).rentalOnlyAvailable,false);
   assert.throws(()=>cardAmounts({...pickup,...change},'rental'),e=>e.code==='PAYMENT_NOT_ALLOWED');
 }
 const original=ReservationV2Model.findOne;
 try {
  for(const fulfillmentMethod of ['balikovna','balikovna_address']) {
   const reservation={...record.toObject(),fulfillmentMethod,status:'confirmed',advanceRequired:200,paymentOptions:{gateway:'revolut',qrEnabled:true,defaultMethod:'qr'}};
   const payment=publicPaymentSummary(reservation);
   assert.equal(payment.rentalOnlyAvailable,false);
   assert.throws(()=>cardAmounts(reservation,'rental'),e=>e.code==='PAYMENT_NOT_ALLOWED');
   assert.equal(payment.paymentOptions.defaultMethod,'online');
   assert.equal(payment.paymentInstructions,null);
   assert.equal(payment.fullPaymentInstructions,null);
   ReservationV2Model.findOne=()=>({lean:()=>({exec:async()=>reservation})});
   for(const kind of ['advance','rental','full','cash']) await assert.rejects(reportReservationPayment(reservation.reservationNumber,{}, {kind,amount:200,operationId:'11111111-1111-4111-8111-111111111111'},'test'),e=>e.code==='PAYMENT_NOT_ALLOWED');
  }
 } finally {ReservationV2Model.findOne=original;}
 console.log('Delivery requires online payment; QR and cash reports rejected');
}
checkDeliveryPaymentPolicy().catch(error=>{console.error(error);process.exitCode=1;});
