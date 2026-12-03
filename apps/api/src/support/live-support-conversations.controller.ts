import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { MerchantAuthGuard } from '../merchant-auth/merchant-auth.guard';
import { SuperAdminAuthGuard } from '../superadmin-auth/superadmin-auth.guard';
import { TenantGuard } from '../common/tenant.guard';
import { CurrentTenant } from '../common/request.decorator';
import { LiveSupportConversationsService } from './live-support-conversations.service';
@Controller()
export class LiveSupportConversationsController{
 constructor(private readonly svc:LiveSupportConversationsService){}
 @UseGuards(MerchantAuthGuard,TenantGuard)
 @Get('admin/live-support/options') options(@Query('locale') l='tr'){return this.svc.options(l.slice(0,20));}
 @UseGuards(MerchantAuthGuard,TenantGuard)
 @Get('admin/live-support/categories/:id/articles') articles(@Param('id') id:string,@Query('locale') l='tr'){return this.svc.articles(id,l.slice(0,20));}
 @UseGuards(MerchantAuthGuard,TenantGuard)
 @Get('admin/live-support/categories/:id/articles/:articleId') article(@Param('id') id:string,@Param('articleId') articleId:string,@Query('locale') l='tr'){return this.svc.article(id,articleId,l.slice(0,20));}
 @UseGuards(MerchantAuthGuard,TenantGuard)
 @Post('admin/live-support/categories/:id/suggest') suggest(@Param('id') id:string,@Body() b:any){return this.svc.suggest(id,typeof b?.locale==='string'?b.locale.slice(0,20):'tr',b?.question,b?.articleId);}
 @UseGuards(MerchantAuthGuard,TenantGuard)
 @Get('admin/live-support/conversations') list(@CurrentTenant() t:string,@Req() r:any){return this.svc.merchantList(t,r.user.sub);}
 @UseGuards(MerchantAuthGuard,TenantGuard)
 @Post('admin/live-support/conversations') create(@CurrentTenant() t:string,@Req() r:any,@Body() b:any){return this.svc.create(t,r.user.sub,b);}
 @UseGuards(MerchantAuthGuard,TenantGuard)
 @Get('admin/live-support/conversations/:id') detail(@CurrentTenant() t:string,@Req() r:any,@Param('id') id:string){return this.svc.merchantDetail(t,r.user.sub,id);}
 @UseGuards(MerchantAuthGuard,TenantGuard)
 @Patch('admin/live-support/conversations/:id') act(@CurrentTenant() t:string,@Req() r:any,@Param('id') id:string,@Body() b:any){return this.svc.merchantAct(t,r.user.sub,id,b);}
 @UseGuards(SuperAdminAuthGuard)
 @Get('superadmin/live-support/conversations') masterList(@Req() r:any,@Query('filter') f='active'){return this.svc.masterList(r.superAdmin.sub,f);}
 @UseGuards(SuperAdminAuthGuard)
 @Get('superadmin/live-support/conversations/:id') masterDetail(@Req() r:any,@Param('id') id:string){return this.svc.masterDetail(r.superAdmin.sub,id);}
 @UseGuards(SuperAdminAuthGuard)
 @Patch('superadmin/live-support/conversations/:id') masterAct(@Req() r:any,@Param('id') id:string,@Body() b:any){return this.svc.masterAct(r.superAdmin.sub,id,b);}
}
