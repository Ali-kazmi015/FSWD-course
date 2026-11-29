import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

// Validates that route parameters like :id are strictly positive integers (>= 1).
@Injectable()
export class PositiveIntPipe implements PipeTransform<unknown, number> {
  transform(value: unknown): number {
    if (typeof value === 'number') {
      if (Number.isInteger(value) && value >= 1) {
        return value;
      }
      throw new BadRequestException('Route ID must be a positive integer');
    }

    if (typeof value === 'string' && /^\d+$/.test(value)) {
      const parsed = Number(value);
      if (Number.isInteger(parsed) && parsed >= 1) {
        return parsed;
      }
    }

    throw new BadRequestException('Route ID must be a positive integer');
  }
}
