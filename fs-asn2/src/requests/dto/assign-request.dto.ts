import { IsInt, Min } from 'class-validator';

export class AssignRequestDto {
  @IsInt()
  @Min(1)
  technicianId: number;
}
