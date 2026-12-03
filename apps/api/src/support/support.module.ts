import { Module } from '@nestjs/common';
import { MerchantAuthGuard } from '../merchant-auth/merchant-auth.guard';
import { SuperAdminAuthGuard } from '../superadmin-auth/superadmin-auth.guard';
import { TenantGuard } from '../common/tenant.guard';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';
import { LiveSupportSettingsService } from './live-support-settings.service';
import { LiveSupportSettingsController, PublicLiveSupportController } from './live-support-settings.controller';
import { LiveSupportService } from './live-support.service';
import { MasterLiveSupportController, MerchantLiveSupportController } from './live-support.controller';

@Module({ controllers: [SupportController, LiveSupportSettingsController, PublicLiveSupportController, MasterLiveSupportController, MerchantLiveSupportController], providers: [SupportService, LiveSupportService, LiveSupportSettingsService, MerchantAuthGuard, SuperAdminAuthGuard, TenantGuard] })
export class SupportModule {}
