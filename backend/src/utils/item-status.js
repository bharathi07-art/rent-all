export function updateItemStatus(item) {
  if (item.quantity === 0) item.status = 'sold';
  else if (item.quantity > item.reservedQuantity) item.status = 'available';
  else item.status = 'rented';
  return item;
}
