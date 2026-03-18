import { Reflector } from '@nestjs/core';

export const RequireLogin = Reflector.createDecorator<boolean>();

export const RequirePermission = Reflector.createDecorator<string[]>();
