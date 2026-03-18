import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { RequireLogin } from './custom-decorator'; // 引入新定义的装饰器
import { Observable } from 'rxjs';

interface JwtPayload {
  user: {
    username: string;
    roles: any[];
  };
}

@Injectable()
export class LoginGuard implements CanActivate {
  // 推荐使用构造器注入，结构更清晰
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const request = context.switchToHttp().getRequest<Request>();

    // 1. 使用装饰器引用而非字符串，具备类型推导
    const requireLogin = this.reflector.getAllAndOverride(RequireLogin, [
      context.getHandler(),
      context.getClass(),
    ]);

    // 如果没有标注 @RequireLogin()，直接放行
    if (!requireLogin) {
      return true;
    }

    const authorization = request.headers.authorization;

    if (!authorization) {
      throw new UnauthorizedException('用户未登录');
    }

    try {
      // 2. 增强健壮性：检查 Bearer 格式
      const parts = authorization.split(' ');
      if (parts.length !== 2 || parts[0] !== 'Bearer') {
        throw new UnauthorizedException('Token 格式错误');
      }

      const token = parts[1];
      const data = this.jwtService.verify<JwtPayload>(token);

      // 3. 此时 request.user 已在 .d.ts 中扩展，或直接断言
      request.user = data.user;

      return true;
    } catch (e) {
      // 如果是过期或伪造，统一抛出
      throw new UnauthorizedException('token 失效，请重新登录');
    }
  }
}
