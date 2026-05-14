import { Controller, Get } from '@nestjs/common';

interface HealthResponse {
  status: 'UP';
  service: string;
  timestamp: string;
}

/**
 * 헬스체크 엔드포인트.
 *
 * Spring Boot Actuator(`/actuator/health`)와 NestJS 표준(`/health`) 양쪽 alias 제공 —
 * Strangler 라우팅 전환 시 Nginx 헬스체크 path를 유지하기 위함.
 */
@Controller()
export class HealthController {
  private build(): HealthResponse {
    return {
      status: 'UP',
      service: 'songs-back-end',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('health')
  check(): HealthResponse {
    return this.build();
  }

  @Get('actuator/health')
  actuatorAlias(): HealthResponse {
    return this.build();
  }
}
