const { Controller, Get, UseGuards, Inject } = require('@nestjs/common');
const { JwtAuthGuard } = require('../common/jwt-auth.guard');
const { RolesGuard } = require('../common/roles.guard');
const { Roles } = require('../common/roles.decorator');
const { AdminDashboardService } = require('./admin-dashboard.service');

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'staff')
@Controller('admin/dashboard')
class AdminDashboardController {
  constructor(@Inject(AdminDashboardService) dashboardService) {
    this.dashboardService = dashboardService;
  }

  @Get()
  summary() {
    return this.dashboardService.getSummary();
  }
}

module.exports = { AdminDashboardController };
