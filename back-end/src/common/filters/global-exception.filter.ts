import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

/**
 * 모든 예외를 Spring `GlobalExceptionHandler`와 동일한 응답 본문으로 변환:
 *
 * - 기본: `{ "message": "..." }`
 * - 검증 실패: `{ "message": "입력값 검증에 실패했습니다.", "errors": { field: msg, ... } }`
 *
 * HTTP 상태 매핑:
 * - HttpException → 해당 status
 * - 그 외 throwable → 500 INTERNAL_SERVER_ERROR
 *
 * NestJS 기본 `{ statusCode, message, error }` 포맷을 Spring 호환 `{ message, errors? }`로
 * 단일화하여 프론트 호환성을 보장한다.
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = this.toResponseBody(exception);
      res.status(status).json(body);
      return;
    }

    const message = exception instanceof Error ? exception.message : String(exception);
    this.logger.error(`Unhandled exception: ${message}`, exception instanceof Error ? exception.stack : undefined);
    res
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ message: '서버 내부 오류가 발생했습니다.' });
  }

  /**
   * HttpException → Spring 호환 본문 변환.
   * - class-validator가 반환하는 `{ message: string[] | string, statusCode, error }` 구조에서
   *   message[]는 검증 실패 → errors 맵으로 펴서 응답.
   */
  private toResponseBody(exception: HttpException): Record<string, unknown> {
    const raw = exception.getResponse();

    // 단순 문자열 응답
    if (typeof raw === 'string') {
      return { message: raw };
    }

    // class-validator 검증 실패: { message: string[], error, statusCode }
    if (typeof raw === 'object' && raw !== null) {
      const obj = raw as Record<string, unknown>;
      const rawMessage = obj.message;

      if (Array.isArray(rawMessage)) {
        return {
          message: '입력값 검증에 실패했습니다.',
          errors: this.toFieldErrors(rawMessage),
        };
      }

      // 커스텀 ValidationPipe가 미리 errors 맵을 만들었다면 그대로 보존 (Spring 호환).
      if (typeof rawMessage === 'string' && obj.errors && typeof obj.errors === 'object') {
        return { message: rawMessage, errors: obj.errors };
      }

      // 단일 message 필드만 노출 — Spring 동등
      if (typeof rawMessage === 'string') {
        return { message: rawMessage };
      }
    }

    // 알 수 없는 형태 — fallback
    return { message: exception.message };
  }

  /**
   * class-validator 메시지 배열을 필드맵으로 변환.
   * class-validator는 보통 `"<field>는 ..."` 형태로 메시지를 반환하므로 필드명을 추출하기 어려움.
   * 안전한 대안: `_messages` 키로 배열을 보존 + `errors`는 인덱스 기반.
   *
   * 실제로 Spring과 완벽한 1:1을 원하면 DTO에 message 옵션을 모두 제공하고,
   * 컨트롤러 레벨 ValidationPipe에서 fields 정보를 직접 잡아야 한다 — Phase 4.2에서 처리.
   */
  private toFieldErrors(messages: unknown[]): Record<string, string> {
    const out: Record<string, string> = {};
    messages.forEach((m, i) => {
      if (typeof m === 'string') {
        out[`error${i + 1}`] = m;
      }
    });
    return out;
  }
}
