using System.Security.Claims;
using System.Text;
using MongoDB.Bson;

namespace RentalCars.Api;

public static class ApiHelpers
{
    public static IResult Error(int status, string message) =>
        Results.Json(new { message }, statusCode: status);

    public static bool IsObjectId(string? value) =>
        !string.IsNullOrWhiteSpace(value) && ObjectId.TryParse(value, out _);

    public static string? UserId(ClaimsPrincipal user) => user.FindFirst("sub")?.Value;

    public static ItemDto ToDto(ItemDocument item) => new(
        item.Id,
        item.Name,
        item.Description,
        item.Image,
        item.Category,
        item.DailyRent,
        item.BuyPrice,
        item.Quantity,
        item.ReservedQuantity,
        Math.Max(0, item.Quantity - item.ReservedQuantity),
        item.Status,
        item.CreatedAt);

    public static RentalItemDto ToRentalItemDto(ItemDocument item) => new(
        item.Id, item.Name, item.Category, item.Image, item.DailyRent, item.BuyPrice);

    public static AccountDto ToAccountDto(UserDocument user) =>
        new(user.Id, user.Name, user.Email, user.Role);

    public static RentalDto ToRentalDto(
        RentalDocument rental,
        ItemDocument? item,
        UserDocument? client,
        bool includeClient)
    {
        object? clientValue = includeClient
            ? client is null ? null : new RentalClientDto(client.Id, client.Name, client.Email)
            : rental.ClientId;

        return new RentalDto(
            rental.Id,
            clientValue,
            item is null ? null : ToRentalItemDto(item),
            rental.StartDate,
            rental.Days,
            rental.TotalRent,
            rental.Status,
            rental.BuyDate,
            rental.PurchasePrice,
            rental.ReturnedAt,
            rental.CreatedAt);
    }

    public static string HashPassword(string password) =>
        BCrypt.Net.BCrypt.HashPassword(password, workFactor: 12);

    public static bool VerifyPassword(string password, string hash) =>
        BCrypt.Net.BCrypt.Verify(password, hash);

    public static bool HasValidPasswordLength(string password) =>
        Encoding.UTF8.GetByteCount(password) is >= 8 and <= 72;

    public static void RefreshItemStatus(ItemDocument item)
    {
        item.Status = item.Quantity == 0
            ? "sold"
            : item.Quantity > item.ReservedQuantity
                ? "available"
                : "rented";
    }
}
