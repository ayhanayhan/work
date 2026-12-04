import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { CurrentTenant } from '../common/request.decorator';
import { TenantGuard } from '../common/tenant.guard';
import { MerchantAuthGuard } from '../merchant-auth/merchant-auth.guard';
import { SuperAdminAuthGuard } from '../superadmin-auth/superadmin-auth.guard';
import { LiveSupportService } from './live-support.service';

@Controller('admin/live-support')
@UseGuards(MerchantAuthGuard, TenantGuard)
export class MerchantLiveSupportController {
  constructor(private readonly support: LiveSupportService) {}

  @Get()
  state(@CurrentTenant() tenantId: string, @Req() req: { user: { sub: string } }) {
    return this.support.merchantState(tenantId, req.user.sub);
  }

  @Post()
  start(
    @CurrentTenant() tenantId: string,
    @Req() req: { user: { sub: string } },
    @Body() body: { message?: unknown; subject?: unknown },
  ) {
    return this.support.start(tenantId, req.user.sub, body);
  }

  @Patch(':id')
  action(
    @CurrentTenant() tenantId: string,
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body() body: { action?: unknown; stars?: unknown; comment?: unknown },
  ) {
    return this.support.merchantAction(tenantId, req.user.sub, id, body);
  }

  @Post(':id/messages')
  reply(
    @CurrentTenant() tenantId: string,
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body('message') message: unknown,
  ) {
    return this.support.reply(tenantId, req.user.sub, id, message);
  }
}

@Controller('superadmin/live-support/conversations')
@UseGuards(SuperAdminAuthGuard)
export class MasterLiveSupportController {
  constructor(private readonly support: LiveSupportService) {}

  @Get()
  list(@Req() req: { superAdmin: { sub: string } }, @Query('filter') filter: string) {
    return this.support.list(req.superAdmin.sub, filter);
  }

  @Get(':id')
  detail(@Req() req: { superAdmin: { sub: string } }, @Param('id') id: string) {
    return this.support.detail(req.superAdmin.sub, id);
  }

  @Patch(':id')
  act(
    @Req() req: { superAdmin: { sub: string } },
    @Param('id') id: string,
    @Body() body: { action?: unknown; message?: unknown },
  ) {
    return this.support.act(req.superAdmin.sub, id, body);
  }
}
