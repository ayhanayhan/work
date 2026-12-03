import { Module } from '@nestjs/common';
import { MerchantAuthGuard } from '../merchant-auth/merchant-auth.guard';
import { SuperAdminAuthGuard } from '../superadmin-auth/superadmin-auth.guard';
import { TenantGuard } from '../common/tenant.guard';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';
import { LiveSupportSettingsService } from './live-support-settings.service';
import { LiveSupportSettingsController } from './live-support-settings.controller';
import { LiveSupportConversationsController } from './live-support-conversations.controller';
import { LiveSupportConversationsService } from './live-support-conversations.service';
@Module({ controllers: [SupportController, LiveSupportSettingsController, LiveSupportConversationsController], providers: [SupportService, LiveSupportSettingsService, LiveSupportConversationsService, MerchantAuthGuard, SuperAdminAuthGuard, TenantGuard] })
export class SupportModule {}
