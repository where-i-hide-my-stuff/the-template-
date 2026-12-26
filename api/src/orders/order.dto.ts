import { ApiProperty } from '@nestjs/swagger';
import { OrderStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsIn,
  IsInt,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class OrderLineInput {
  @IsInt()
  @Min(1)
  @Max(2147483647)
  @ApiProperty()
  itemId: number;

  @IsInt()
  @Min(1)
  @Max(1000)
  @ApiProperty()
  quantity: number;
}

// Only item ids and quantities: prices and the owner always come from the server
export class OrderInput {
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ArrayUnique((line: OrderLineInput) => line?.itemId)
  @ValidateNested({ each: true })
  @Type(() => OrderLineInput)
  @ApiProperty({ type: [OrderLineInput] })
  lines: OrderLineInput[];

  // A new random id for each order. Sending the same one again returns the first order
  @IsUUID()
  @ApiProperty()
  requestId: string;
}

export class OrderStatusInput {
  @IsIn([OrderStatus.PAID, OrderStatus.CANCELLED])
  @ApiProperty({ enum: [OrderStatus.PAID, OrderStatus.CANCELLED] })
  status: OrderStatus;
}

export class OrderId {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  @ApiProperty()
  id: number;
}
