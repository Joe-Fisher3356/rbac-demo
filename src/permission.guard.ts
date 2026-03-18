import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException, // 建议权限不足抛 403
} from '@nestjs/common';
import { Request } from 'express';
import { UserService } from './user/user.service';
import { Reflector } from '@nestjs/core';
import { RequirePermission } from './custom-decorator';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly userService: UserService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request: Request = context.switchToHttp().getRequest();

    // 1. 获取该资源所要求的权限
    // 注意：一定要放在最前面，如果没有要求权限，后面查库的开销都可以省掉
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      RequirePermission,
      [context.getHandler(), context.getClass()],
    );

    console.log('requiredPermissions', requiredPermissions);

    // 如果没有要求权限，直接放行
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    // 2. 身份校验拦截
    if (!request.user) {
      throw new UnauthorizedException('用户未登录');
    }

    // 3. 从数据库获取最新权限（如果 JWT 里没存权限的话）
    const roles = await this.userService.findRolesByIds(
      request.user.roles.map((item) => item.id),
    );

    console.log('user roles', JSON.stringify(roles, null, 2));

    // 4. 用户拥有的所有权限去重并转为 Set
    // 使用 flatMap 拍平，并直接在 map 里提取 name 构造 Set
    const userPermissionSet = new Set(
      roles.flatMap((role) => role.permissions).map((p) => p.name),
    );

    // 5. 权限比对
    const hasPermission = requiredPermissions.every((rp) =>
      userPermissionSet.has(rp),
    );

    if (!hasPermission) {
      // 登录了但没权限应该返回 403 (Forbidden)
      throw new ForbiddenException('您没有访问该接口的权限');
    }

    return true;
  }
}
