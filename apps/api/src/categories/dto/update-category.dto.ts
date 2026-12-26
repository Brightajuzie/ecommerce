import { OmitType, PartialType } from "@nestjs/swagger";
import { CreateCategoryDto } from "./create-category.dto";

// The slug stays as created, so renaming never breaks anything keyed on it.
export class UpdateCategoryDto extends PartialType(
  OmitType(CreateCategoryDto, ["slug", "parentId"] as const),
) {}
