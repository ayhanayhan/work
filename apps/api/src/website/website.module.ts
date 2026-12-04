import {Module} from '@nestjs/common';
import {WebsiteController} from './website.controller';
import {WebsiteService} from './website.service';
import {SuperAdminAuthGuard} from '../superadmin-auth/superadmin-auth.guard';

import {WebsiteHelpController} from './website-help.controller';
import {WebsiteHelpService} from './website-help.service';

@Module({controllers:[WebsiteController,WebsiteHelpController],providers:[WebsiteService,WebsiteHelpService,SuperAdminAuthGuard]})
export class WebsiteModule {}
