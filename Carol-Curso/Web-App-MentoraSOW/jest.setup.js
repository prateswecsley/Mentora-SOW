import '@testing-library/jest-dom'
import { TextEncoder, TextDecoder } from 'util';
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

class MockResponse {
  constructor(body, init) {
    this.body = body;
    this.status = init?.status || 200;
    this.ok = this.status >= 200 && this.status < 300;
  }
  async json() {
    return typeof this.body === 'string' ? JSON.parse(this.body) : this.body;
  }
}
global.Response = MockResponse;

// Do not globally override Request, node environment might not like it with NextRequest
global.Request = class Request {
  constructor(input, init) {
    Object.defineProperty(this, 'url', { value: input, writable: true });
    this.method = init?.method || 'GET';
    this.body = init?.body || null;
  }
  async json() {
    if (this.body) {
      if (typeof this.body === 'string') {
        return JSON.parse(this.body);
      }
      return this.body;
    }
    return {};
  }
};

// Silence console.error during tests
global.console = {
  ...console,
  error: jest.fn(),
};
