const { Catch, Logger } = require('@nestjs/common');
const { Error: MongooseError, mongo } = require('mongoose');

const LABELS = {
  categoryId: 'Category',
  salePrice: 'Sale price',
  sku: 'SKU',
  slug: 'Web address',
  discountType: 'Discount type',
  discountValue: 'Discount value',
  minOrderAmount: 'Minimum order amount',
  usageLimit: 'Usage limit',
  startDate: 'Start date',
  endDate: 'End date',
  orderStatus: 'Order status',
  moderationStatus: 'Review status',
};

/** 'variants.0.sku' -> 'SKU (variants)', 'salePrice' -> 'Sale price'. */
function label(path) {
  const parts = path.split('.');
  const field = parts[parts.length - 1];
  const name = LABELS[field] || field.charAt(0).toUpperCase() + field.slice(1);
  return parts.length > 1 ? `${name} (${parts[0]})` : name;
}

function describe(path, error) {
  switch (error.kind) {
    case 'required':
      return `${label(path)} is required`;
    case 'min':
      return `${label(path)} must be at least ${error.properties.min}`;
    case 'max':
      return `${label(path)} must be at most ${error.properties.max}`;
    case 'user defined':
      return error.message;
    default:
      return `${label(path)} is not valid`;
  }
}

/** Turns database validation errors into readable 4xx responses instead of a bare 500. */
@Catch(MongooseError.ValidationError, MongooseError.CastError, mongo.MongoServerError)
class MongoExceptionFilter {
  catch(exception, host) {
    let status = 500;
    let message = 'Internal server error';

    if (exception instanceof MongooseError.ValidationError) {
      status = 400;
      message = Object.entries(exception.errors)
        .map(([path, error]) => describe(path, error))
        .join(', ');
    } else if (exception instanceof MongooseError.CastError) {
      status = 400;
      message = `${label(exception.path)} is not valid`;
    } else if (exception.code === 11000) {
      const [field] = Object.keys(exception.keyPattern || {});
      status = 409;
      message = `${label(field || 'value')} "${exception.keyValue?.[field]}" is already in use`;
    } else {
      new Logger('MongoExceptionFilter').error(exception.stack);
    }

    host.switchToHttp().getResponse().status(status).json({ statusCode: status, message });
  }
}

module.exports = { MongoExceptionFilter };
