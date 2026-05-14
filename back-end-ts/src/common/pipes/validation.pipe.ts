import { BadRequestException, ValidationPipe, ValidationPipeOptions } from '@nestjs/common';
import { ValidationError } from 'class-validator';

/**
 * Spring `MethodArgumentNotValidException` 응답과 1:1 매칭되는 검증 파이프.
 *
 * 응답 본문:
 *   { "message": "입력값 검증에 실패했습니다.", "errors": { "<field>": "<msg>", ... } }
 *
 * Spring과의 차이:
 * - field 이름이 nested 시 dot-notation (`address.city`)
 * - 한 필드에 여러 violation일 경우 마지막 메시지로 덮어씌움
 */
export function createValidationPipe(): ValidationPipe {
  const options: ValidationPipeOptions = {
    whitelist: true,
    forbidNonWhitelisted: false,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
    exceptionFactory: (errors: ValidationError[]) => {
      const fieldErrors = flattenErrors(errors);
      return new BadRequestException({
        message: '입력값 검증에 실패했습니다.',
        errors: fieldErrors,
      });
    },
  };
  return new ValidationPipe(options);
}

function flattenErrors(
  errors: ValidationError[],
  parentPath = '',
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const err of errors) {
    const path = parentPath ? `${parentPath}.${err.property}` : err.property;
    if (err.constraints) {
      const messages = Object.values(err.constraints);
      out[path] = messages[messages.length - 1] ?? '유효하지 않은 값입니다.';
    }
    if (err.children && err.children.length > 0) {
      Object.assign(out, flattenErrors(err.children, path));
    }
  }
  return out;
}
