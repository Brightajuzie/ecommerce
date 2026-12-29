import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { ProductApprovalStatus } from "@prisma/client";
import {
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";

export class ReviewProductDto {
  @ApiProperty({ enum: ["APPROVED", "REJECTED"] })
  @IsIn([ProductApprovalStatus.APPROVED, ProductApprovalStatus.REJECTED])
  decision: "APPROVED" | "REJECTED";

  @ApiPropertyOptional({ description: "Required when rejecting" })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @ApiProperty({ description: "updatedAt of the version being reviewed" })
  @IsISO8601()
  updatedAt: string;
}
