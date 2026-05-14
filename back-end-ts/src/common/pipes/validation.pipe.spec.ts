import { BadRequestException, ArgumentMetadata } from '@nestjs/common';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { createValidationPipe } from './validation.pipe';

class CreateDto {
  @IsString()
  @MinLength(1, { message: '플레이리스트 이름은 필수입니다.' })
  @MaxLength(100, { message: '플레이리스트 이름은 100자 이내여야 합니다.' })
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}

const meta: ArgumentMetadata = { type: 'body', metatype: CreateDto, data: undefined };

describe('createValidationPipe — Spring-shaped error body', () => {
  it('valid input passes through (transformed to class instance)', async () => {
    const pipe = createValidationPipe();
    const result = await pipe.transform({ name: 'OK' }, meta);
    expect(result).toBeInstanceOf(CreateDto);
    expect(result.name).toBe('OK');
  });

  it('invalid input throws BadRequestException with field-keyed errors', async () => {
    const pipe = createValidationPipe();
    try {
      await pipe.transform({ name: '' }, meta);
      fail('Expected BadRequestException');
    } catch (e) {
      expect(e).toBeInstanceOf(BadRequestException);
      const body = (e as BadRequestException).getResponse() as {
        message: string;
        errors: Record<string, string>;
      };
      expect(body.message).toBe('입력값 검증에 실패했습니다.');
      expect(body.errors.name).toContain('플레이리스트 이름은 필수입니다.');
    }
  });

  it('multiple field errors map to dot-notation field paths', async () => {
    class Outer {
      @IsString()
      @MinLength(1, { message: 'required' })
      title!: string;
    }
    const pipe = createValidationPipe();
    const m: ArgumentMetadata = { type: 'body', metatype: Outer, data: undefined };
    try {
      await pipe.transform({}, m);
      fail('Expected BadRequestException');
    } catch (e) {
      const body = (e as BadRequestException).getResponse() as {
        errors: Record<string, string>;
      };
      expect(body.errors.title).toBeDefined();
    }
  });
});
