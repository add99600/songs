import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'UP',
      service: 'back-end-ts',
      timestamp: new Date().toISOString(),
    };
  }
}
