import {
  ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { Response } from 'express';
import { GlobalExceptionFilter } from './global-exception.filter';

function makeHost(): { host: ArgumentsHost; status: jest.Mock; json: jest.Mock } {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const res = { status } as unknown as Response;
  const host = {
    switchToHttp: () => ({
      getResponse: () => res,
      getRequest: () => ({}),
    }),
  } as ArgumentsHost;
  return { host, status, json };
}

describe('GlobalExceptionFilter (Spring response shape parity)', () => {
  const filter = new GlobalExceptionFilter();

  it('NotFoundException → { message } at 404', () => {
    const { host, status, json } = makeHost();
    filter.catch(new NotFoundException('플레이리스트를 찾을 수 없습니다. id=1'), host);
    expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(json).toHaveBeenCalledWith({ message: '플레이리스트를 찾을 수 없습니다. id=1' });
  });

  it('ForbiddenException → { message } at 403', () => {
    const { host, status, json } = makeHost();
    filter.catch(new ForbiddenException('해당 플레이리스트에 대한 권한이 없습니다.'), host);
    expect(status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    expect(json).toHaveBeenCalledWith({ message: '해당 플레이리스트에 대한 권한이 없습니다.' });
  });

  it('BadRequestException with array message (validator) → flattens to errors map', () => {
    const { host, status, json } = makeHost();
    const validationExc = new BadRequestException({
      message: ['name should not be empty', 'description must be a string'],
      statusCode: 400,
      error: 'Bad Request',
    });
    filter.catch(validationExc, host);
    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    const body = json.mock.calls[0][0];
    expect(body.message).toBe('입력값 검증에 실패했습니다.');
    expect(body.errors).toBeDefined();
    expect(Object.keys(body.errors).length).toBe(2);
  });

  it('BadRequestException with field-keyed errors (custom pipe) is preserved', () => {
    const { host, status, json } = makeHost();
    // 우리 커스텀 파이프가 만드는 형태
    const custom = new BadRequestException({
      message: '입력값 검증에 실패했습니다.',
      errors: { name: '플레이리스트 이름은 필수입니다.' },
    });
    filter.catch(custom, host);
    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith({
      message: '입력값 검증에 실패했습니다.',
      errors: { name: '플레이리스트 이름은 필수입니다.' },
    });
  });

  it('HttpException with plain string body', () => {
    const { host, status, json } = makeHost();
    filter.catch(new HttpException('이미 존재합니다', 409), host);
    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({ message: '이미 존재합니다' });
  });

  it('Non-HttpException → 500 with generic message', () => {
    const { host, status, json } = makeHost();
    filter.catch(new Error('boom'), host);
    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith({ message: '서버 내부 오류가 발생했습니다.' });
  });

  it('throw of non-Error value still produces 500 generic response', () => {
    const { host, status, json } = makeHost();
    filter.catch('something weird', host);
    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith({ message: '서버 내부 오류가 발생했습니다.' });
  });
});
