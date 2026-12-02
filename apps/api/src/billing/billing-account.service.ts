import {Injectable,NotFoundException} from '@nestjs/common';
import {PrismaService} from '../prisma/prisma.service';

@Injectable()
export class BillingAccountService {
  constructor(private readonly prisma:PrismaService){}
  async accountSummary(tenantId:string){
    const now=new Date();const monthStart=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1));
    const [tenant,subscription,payments,invoices,productCount,orderCount,staffCount]=await Promise.all([
      this.prisma.tenant.findUnique({where:{id:tenantId},select:{id:true,name:true,companyName:true,email:true,phone:true,taxNumber:true,taxOffice:true,addressText:true,status:true,trialEndsAt:true,createdAt:true}}),
      this.prisma.subscription.findFirst({where:{tenantId},include:{plan:true},orderBy:{createdAt:'desc'}}),
      this.prisma.planPayment.findMany({where:{tenantId},select:{id:true,plan:{select:{name:true,code:true}},billing:true,amount:true,subtotal:true,discountTotal:true,currency:true,status:true,provider:true,providerPaymentId:true,couponCode:true,paidAt:true,createdAt:true},orderBy:{createdAt:'desc'},take:50}),
      this.prisma.billingInvoice.findMany({where:{tenantId},select:{id:true,invoiceNumber:true,total:true,currency:true,status:true,providerPaymentId:true,issuedAt:true,paidAt:true},orderBy:{issuedAt:'desc'},take:50}),
      this.prisma.product.count({where:{storeId:tenantId}}),
      this.prisma.order.count({where:{storeId:tenantId,createdAt:{gte:monthStart}}}),
      this.prisma.membership.count({where:{tenantId}}),
    ]);
    if(!tenant)throw new NotFoundException('Mağaza bulunamadı');
    const plan=subscription?.plan||null;
    const usage={products:{used:productCount,limit:plan?.maxProducts??null},staff:{used:staffCount,limit:plan?.maxStaff??null},ordersThisMonth:{used:orderCount,limit:plan?.maxOrdersPerMonth??null}};
    const history=payments.map(p=>({id:p.id,planName:p.plan.name,planCode:p.plan.code,billing:p.billing,amount:Number(p.amount),subtotal:p.subtotal==null?null:Number(p.subtotal),discountTotal:Number(p.discountTotal||0),currency:p.currency,status:p.status,provider:p.provider,providerPaymentId:p.providerPaymentId||null,couponCode:p.couponCode||null,paidAt:p.paidAt,createdAt:p.createdAt}));
    return{tenant:{name:tenant.name,companyName:tenant.companyName,email:tenant.email,phone:tenant.phone,taxNumber:tenant.taxNumber,taxOffice:tenant.taxOffice,address:tenant.addressText,status:tenant.status,trialEndsAt:tenant.trialEndsAt,createdAt:tenant.createdAt},subscription:subscription?{id:subscription.id,status:subscription.status,startsAt:subscription.startsAt,trialEndsAt:subscription.trialEndsAt,currentPeriodStart:subscription.currentPeriodStart,currentPeriodEnd:subscription.currentPeriodEnd,cancelAtPeriodEnd:subscription.cancelAtPeriodEnd,plan:plan?{id:plan.id,name:plan.name,code:plan.code,description:plan.description,monthlyPrice:Number(plan.monthlyPrice),yearlyPrice:plan.yearlyPrice==null?null:Number(plan.yearlyPrice),currency:plan.currency,trialDays:plan.trialDays,maxStaff:plan.maxStaff,maxProducts:plan.maxProducts,maxOrdersPerMonth:plan.maxOrdersPerMonth,features:plan.features}:null}:null,usage,paymentHistory:history,invoices:invoices.map(i=>({id:i.id,invoiceNumber:i.invoiceNumber,total:Number(i.total),currency:i.currency,status:i.status,providerPaymentId:i.providerPaymentId,issuedAt:i.issuedAt,paidAt:i.paidAt}))};
  }
}
