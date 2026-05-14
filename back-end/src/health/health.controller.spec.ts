import { HealthController } from './health.controller';

describe('HealthController', () => {
  const ctrl = new HealthController();

  it('GET /health returns UP with service name and ISO timestamp', () => {
    const r = ctrl.check();
    expect(r.status).toBe('UP');
    expect(r.service).toBe('songs-back-end');
    expect(() => new Date(r.timestamp).toISOString()).not.toThrow();
  });

  it('GET /actuator/health returns the same shape (Spring Boot Actuator alias)', () => {
    const a = ctrl.actuatorAlias();
    expect(a.status).toBe('UP');
    expect(a.service).toBe('songs-back-end');
  });
});
