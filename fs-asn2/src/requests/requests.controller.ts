import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { PositiveIntPipe } from '../common/pipes/positive-int.pipe';
import { AssignRequestDto } from './dto/assign-request.dto';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { ListRequestsQueryDto } from './dto/list-requests-query.dto';
import { ReopenRequestDto } from './dto/reopen-request.dto';
import { ResolveRequestDto } from './dto/resolve-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
import { RequestsService } from './requests.service';

@Controller('requests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RequestsController {
  private readonly logger = new Logger('Lifecycle');

  constructor(private readonly requestsService: RequestsService) {}

  // Instrumented protected endpoint used to demonstrate the complete NestJS request lifecycle.
  @Post()
  @Roles(Role.REQUESTER)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateRequestDto,
  ) {
    this.logger.log('[5. Controller] RequestsController.create executing after ValidationPipe');
    return this.requestsService.create(user.id, dto);
  }

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListRequestsQueryDto,
  ) {
    return this.requestsService.list(user, query);
  }

  @Get(':id')
  getDetails(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.getDetails(id, user);
  }

  @Patch(':id')
  @Roles(Role.REQUESTER)
  updateOwnOpen(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateRequestDto,
  ) {
    return this.requestsService.updateOwnOpen(id, user.id, dto);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.REQUESTER)
  cancelOwnOpen(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.cancelOwnOpen(id, user.id);
  }

  @Post(':id/assign')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.DISPATCHER)
  assign(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AssignRequestDto,
  ) {
    return this.requestsService.assign(id, user.id, dto);
  }

  @Post(':id/start')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.TECHNICIAN)
  start(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.start(id, user.id);
  }

  @Post(':id/resolve')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.TECHNICIAN)
  resolve(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ResolveRequestDto,
  ) {
    return this.requestsService.resolve(id, user.id, dto);
  }

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.REQUESTER)
  close(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.close(id, user.id);
  }

  @Post(':id/reopen')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.REQUESTER)
  reopen(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ReopenRequestDto,
  ) {
    return this.requestsService.reopen(id, user.id, dto);
  }

  @Post(':id/feedback')
  @Roles(Role.REQUESTER)
  submitFeedback(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateFeedbackDto,
  ) {
    return this.requestsService.submitFeedback(id, user.id, dto);
  }
}
