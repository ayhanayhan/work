import { Module } from '@nestjs/common';
import { MerchantAuthGuard } from '../merchant-auth/merchant-auth.guard';
import { SuperAdminAuthGuard } from '../superadmin-auth/superadmin-auth.guard';
import { TenantGuard } from '../common/tenant.guard';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';
import { LiveSupportSettingsService } from './live-support-settings.service';
import { LiveSupportSettingsController } from './live-support-settings.controller';
@Module({ controllers: [SupportController, LiveSupportSettingsController], providers: [SupportService, LiveSupportSettingsService, MerchantAuthGuard, SuperAdminAuthGuard, TenantGuard] })
export class SupportModule {}
