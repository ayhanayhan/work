import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { SuperAdminAuthGuard } from '../superadmin-auth/superadmin-auth.guard';
import { LiveSupportSettingsService } from './live-support-settings.service';

@Controller('superadmin/live-support')
@UseGuards(SuperAdminAuthGuard)
export class LiveSupportSettingsController {
  constructor(private readonly svc:LiveSupportSettingsService){}
  @Get('settings') async settings(@Req() req:any){await this.svc.authorize(req.superAdmin.sub,'settings');return this.svc.settings();}
  @Patch('settings') async saveSettings(@Req() req:any,@Body() body:any){await this.svc.authorize(req.superAdmin.sub,'settings');return this.svc.saveSettings(body);}
}

@Controller('public/live-support')
export class PublicLiveSupportController {
  constructor(private readonly settings: LiveSupportSettingsService) {}

  @Get('phone')
  phone() {
    return this.settings.publicPhone();
  }
}
