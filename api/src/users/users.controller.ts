import { Body, Controller, Get, Param, Patch, Query, Req } from '@nestjs/common';
import { Roles } from '../auth/auth.guard';
import { Page } from '../common/page';
import { UserEdit } from './user.dto';
import { IdParam } from '../common/id';
import { UsersService } from './users.service';

// The whole controller is for admins only
@Controller('users')
@Roles('ADMIN')
export class UsersController {
  constructor(private users: UsersService) {}

  @Get()
  list(@Query() page: Page) {
    return this.users.list(page);
  }

  @Get('audit')
  audit(@Query() page: Page) {
    return this.users.auditLog(page);
  }

  @Patch(':id')
  update(@Req() req: { user: { id: number } }, @Param() { id }: IdParam, @Body() changes: UserEdit) {
    return this.users.update(req.user.id, id, changes);
  }
}
