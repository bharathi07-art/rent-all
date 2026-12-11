using System.Text.Json.Serialization;
using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace RentalCars.Api;

[BsonIgnoreExtraElements]
public sealed class UserDocument
{
    [BsonId, BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = string.Empty;

    [BsonElement("name")]
    public string Name { get; set; } = string.Empty;

    [BsonElement("email")]
    public string Email { get; set; } = string.Empty;

    [BsonElement("password")]
    public string Password { get; set; } = string.Empty;

    [BsonElement("role")]
    public string Role { get; set; } = "client";

    [BsonElement("createdAt")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

[BsonIgnoreExtraElements]
public sealed class ItemDocument
{
    [BsonId, BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = string.Empty;

    [BsonElement("name")]
    public string Name { get; set; } = string.Empty;

    [BsonElement("description")]
    public string Description { get; set; } = string.Empty;

    [BsonElement("image")]
    public string Image { get; set; } = string.Empty;

    [BsonElement("category")]
    public string Category { get; set; } = string.Empty;

    [BsonElement("dailyRent")]
    public double DailyRent { get; set; }

    [BsonElement("buyPrice")]
    public double BuyPrice { get; set; }

    [BsonElement("quantity")]
    public int Quantity { get; set; }

    [BsonElement("reservedQuantity")]
    [BsonDefaultValue(0)]
    [BsonIgnoreIfDefault]
    public int ReservedQuantity { get; set; }

    [BsonElement("status")]
    [BsonDefaultValue("available")]
    [BsonIgnoreIfDefault]
    public string Status { get; set; } = "available";

    [BsonElement("createdAt")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

[BsonIgnoreExtraElements]
public sealed class RentalDocument
{
    [BsonId, BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = string.Empty;

    [BsonElement("clientId"), BsonRepresentation(BsonType.ObjectId)]
    public string ClientId { get; set; } = string.Empty;

    [BsonElement("itemId"), BsonRepresentation(BsonType.ObjectId)]
    public string ItemId { get; set; } = string.Empty;

    [BsonElement("startDate")]
    public DateTime? StartDate { get; set; }

    [BsonElement("days")]
    public int Days { get; set; }

    [BsonElement("totalRent")]
    public double TotalRent { get; set; }

    [BsonElement("status")]
    public string Status { get; set; } = "pending";

    [BsonElement("buyDate")]
    public DateTime? BuyDate { get; set; }

    [BsonElement("purchasePrice")]
    public double? PurchasePrice { get; set; }

    [BsonElement("returnedAt")]
    public DateTime? ReturnedAt { get; set; }

    [BsonElement("createdAt")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public sealed record AccountDto(
    [property: JsonPropertyName("id")] string Id,
    string Name,
    string Email,
    string Role);

public sealed record ItemDto(
    [property: JsonPropertyName("_id")] string Id,
    string Name,
    string Description,
    string Image,
    string Category,
    double DailyRent,
    double BuyPrice,
    int Quantity,
    int ReservedQuantity,
    int AvailableQuantity,
    string Status,
    DateTime CreatedAt);

public sealed record RentalItemDto(
    [property: JsonPropertyName("_id")] string Id,
    string Name,
    string Category,
    string Image,
    double DailyRent,
    double BuyPrice);

public sealed record RentalClientDto(
    [property: JsonPropertyName("_id")] string Id,
    string Name,
    string Email);

public sealed record RentalDto(
    [property: JsonPropertyName("_id")] string Id,
    object? ClientId,
    object? ItemId,
    DateTime? StartDate,
    int Days,
    double TotalRent,
    string Status,
    DateTime? BuyDate,
    double? PurchasePrice,
    DateTime? ReturnedAt,
    DateTime CreatedAt);

public sealed record AdminClientDto(
    [property: JsonPropertyName("_id")] string Id,
    string Name,
    string Email,
    DateTime CreatedAt);

public sealed record ItemInput(
    string? Name,
    string? Description,
    string? Image,
    string? Category,
    double? DailyRent,
    double? BuyPrice,
    int? Quantity);
