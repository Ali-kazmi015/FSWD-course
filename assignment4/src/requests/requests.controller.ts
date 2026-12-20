import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums';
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
  constructor(private readonly requestsService: RequestsService) {}

  @Post()
  @Roles(UserRole.REQUESTER)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateRequestDto,
  ) {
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
  @Roles(UserRole.REQUESTER)
  updateOwnOpen(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateRequestDto,
  ) {
    return this.requestsService.updateOwnOpen(id, user.id, dto);
  }

  @Patch(':id/cancel')
  @Roles(UserRole.REQUESTER)
  cancelOwnOpen(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.cancelOwnOpen(id, user.id);
  }

  @Patch(':id/assign')
  @Roles(UserRole.DISPATCHER)
  assign(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AssignRequestDto,
  ) {
    return this.requestsService.assign(id, user.id, dto);
  }

  @Patch(':id/start')
  @Roles(UserRole.TECHNICIAN)
  start(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.start(id, user.id);
  }

  @Patch(':id/resolve')
  @Roles(UserRole.TECHNICIAN)
  resolve(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ResolveRequestDto,
  ) {
    return this.requestsService.resolve(id, user.id, dto);
  }

  @Patch(':id/close')
  @Roles(UserRole.REQUESTER)
  close(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.close(id, user.id);
  }

  @Patch(':id/reopen')
  @Roles(UserRole.REQUESTER)
  reopen(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ReopenRequestDto,
  ) {
    return this.requestsService.reopen(id, user.id, dto);
  }

  @Post(':id/feedback')
  @Roles(UserRole.REQUESTER)
  submitFeedback(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateFeedbackDto,
  ) {
    return this.requestsService.submitFeedback(id, user.id, dto);
  }
}
