import { forwardRef, Module } from "@nestjs/common";
import { PaymentsModule } from "../payments/payments.module";
import { WalletsController } from "./wallets.controller";
import { WalletsService } from "./wallets.service";

@Module({
  imports: [forwardRef(() => PaymentsModule)],
  controllers: [WalletsController],
  providers: [WalletsService],
  exports: [WalletsService],
})
export class WalletsModule {}
