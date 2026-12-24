import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';

export class MarkReadDto {
  @IsArray({ message: 'ids must be a list' })
  @ArrayNotEmpty({ message: 'ids cannot be empty' })
  @ArrayMaxSize(100, { message: 'ids cannot have more than 100 items' })
  @IsUUID(undefined, { each: true, message: 'ids must be valid ids' })
  ids: string[];
}
