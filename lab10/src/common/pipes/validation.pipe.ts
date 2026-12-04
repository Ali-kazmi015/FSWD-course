import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';

@Injectable()
export class SanitizePipe implements PipeTransform {
  transform(value: any, metadata: ArgumentMetadata) {
    console.log(`[4. Pipe] Sanitizing ${metadata.type}`);

    if (
      metadata.type === 'body' &&
      value &&
      typeof value === 'object' &&
      !Array.isArray(value)
    ) {
      const sanitized: Record<string, any> = { ...value };
      for (const key of Object.keys(sanitized)) {
        if (typeof sanitized[key] === 'string') {
          sanitized[key] = sanitized[key].trim();
        }
      }
      if (typeof sanitized.email === 'string') {
        sanitized.email = sanitized.email.toLowerCase();
      }
      return sanitized;
    }

    if (metadata.type === 'param' && typeof value === 'string') {
      return value.trim();
    }

    return value;
  }
}

@Injectable()
export class RequiredFieldsPipe implements PipeTransform {
  constructor(private readonly fields: string[]) {}

  transform(value: any) {
    console.log(`[4. Pipe] Validating required fields: ${this.fields.join(', ')}`);

    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }

    const missing = this.fields.filter(
      (field) =>
        value[field] === undefined ||
        value[field] === null ||
        String(value[field]).trim() === '',
    );

    if (missing.length > 0) {
      throw new BadRequestException(`Missing required fields: ${missing.join(', ')}`);
    }

    return value;
  }
}
