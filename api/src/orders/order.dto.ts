import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderStatus, PaymentMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Text } from '../common/text';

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

  @IsIn(Object.values(PaymentMethod))
  @ApiProperty({ enum: PaymentMethod })
  paymentMethod: PaymentMethod;

  // Number of the OMT, Whish or bank transfer, if already sent
  @IsOptional()
  @Text(0, 100)
  @ApiPropertyOptional()
  paymentReference?: string;

  @Text(1, 100)
  @ApiProperty()
  customerName: string;

  @Text(1, 30)
  @Matches(/^\+?[0-9][0-9 ()-]{5,19}$/, { message: 'Enter a valid phone number' })
  @ApiProperty()
  phone: string;

  @Text(1, 300)
  @ApiProperty()
  address: string;

  @IsOptional()
  @Text(0, 500)
  @ApiPropertyOptional()
  note?: string;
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
