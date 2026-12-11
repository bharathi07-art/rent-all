using System.Security.Claims;
using MongoDB.Bson;
using MongoDB.Driver;

namespace RentalCars.Api;

public static class RentalEndpoints
{
    public static void MapRentalEndpoints(this WebApplication app)
    {
        var rentalsApi = app.MapGroup("/api/rentals");
        rentalsApi.MapPost("/", CreateRental)
            .RequireAuthorization(policy => policy.RequireRole("client"));
        rentalsApi.MapGet("/mine", GetMine)
            .RequireAuthorization(policy => policy.RequireRole("client"));
        rentalsApi.MapGet("/", GetAll)
            .RequireAuthorization(policy => policy.RequireRole("admin"));
        rentalsApi.MapPut("/{id}/approve", Approve)
            .RequireAuthorization(policy => policy.RequireRole("admin"));
        rentalsApi.MapPut("/{id}/reject", Reject)
            .RequireAuthorization(policy => policy.RequireRole("admin"));
        rentalsApi.MapPut("/{id}/return", Return)
            .RequireAuthorization(policy => policy.RequireRole("admin"));
        rentalsApi.MapPut("/{id}/buy", Buy)
            .RequireAuthorization(policy => policy.RequireRole("client"));
    }

    private static async Task<IResult> CreateRental(
        RentalInput? input,
        ClaimsPrincipal principal,
        IMongoCollection<ItemDocument> items,
        IMongoCollection<UserDocument> users,
        IMongoCollection<RentalDocument> rentals)
    {
        var clientId = ApiHelpers.UserId(principal);
        if (input is null || !ApiHelpers.IsObjectId(input.ItemId) ||
            input.Days is < 1 or > 365)
            return ApiHelpers.Error(400, "Choose an item and a rental period from 1 to 365 days.");

        var item = await items.Find(x => x.Id == input.ItemId).FirstOrDefaultAsync();
        if (item is null) return ApiHelpers.Error(404, "Item not found.");
        if (item.Quantity <= item.ReservedQuantity || item.Status == "sold")
            return ApiHelpers.Error(409, "This item is not currently available.");

        var rental = new RentalDocument
        {
            Id = ObjectId.GenerateNewId().ToString(),
            ClientId = clientId!,
            ItemId = item.Id,
            Days = input.Days,
            TotalRent = item.DailyRent * input.Days,
            Status = "pending",
            CreatedAt = DateTime.UtcNow
        };
        await rentals.InsertOneAsync(rental);
        return Results.Json(new
        {
            rental = await PopulateRental(rental, items, users, includeClient: true)
        }, statusCode: 201);
    }

    private static async Task<IResult> GetMine(
        ClaimsPrincipal principal,
        IMongoCollection<ItemDocument> items,
        IMongoCollection<RentalDocument> rentals)
    {
        var clientId = ApiHelpers.UserId(principal)!;
        var records = await rentals.Find(x => x.ClientId == clientId)
            .SortByDescending(x => x.CreatedAt)
            .ToListAsync();
        var result = new List<RentalDto>(records.Count);
        foreach (var rental in records)
        {
            var item = await items.Find(x => x.Id == rental.ItemId).FirstOrDefaultAsync();
            result.Add(ApiHelpers.ToRentalDto(rental, item, null, includeClient: false));
        }
        return Results.Json(new { rentals = result });
    }

    private static async Task<IResult> GetAll(
        IMongoCollection<ItemDocument> items,
        IMongoCollection<UserDocument> users,
        IMongoCollection<RentalDocument> rentals)
    {
        var records = await rentals.Find(FilterDefinition<RentalDocument>.Empty)
            .SortByDescending(x => x.CreatedAt)
            .ToListAsync();
        var result = new List<RentalDto>(records.Count);
        foreach (var rental in records)
        {
            var item = await items.Find(x => x.Id == rental.ItemId).FirstOrDefaultAsync();
            var client = await users.Find(x => x.Id == rental.ClientId).FirstOrDefaultAsync();
            result.Add(ApiHelpers.ToRentalDto(rental, item, client, includeClient: true));
        }
        return Results.Json(new { rentals = result });
    }

    private static async Task<IResult> Approve(
        string id,
        IMongoCollection<ItemDocument> items,
        IMongoCollection<UserDocument> users,
        IMongoCollection<RentalDocument> rentals)
    {
        if (!ApiHelpers.IsObjectId(id)) return ApiHelpers.Error(400, "Invalid rental ID.");
        var now = DateTime.UtcNow;
        var rental = await rentals.FindOneAndUpdateAsync(
            x => x.Id == id && x.Status == "pending",
            Builders<RentalDocument>.Update
                .Set(x => x.Status, "active")
                .Set(x => x.StartDate, now),
            new FindOneAndUpdateOptions<RentalDocument> { ReturnDocument = ReturnDocument.After });
        if (rental is null) return ApiHelpers.Error(409, "Rental is no longer pending.");

        var itemFilter = new BsonDocumentFilterDefinition<ItemDocument>(new BsonDocument("$and", new BsonArray
        {
            new BsonDocument("_id", ObjectId.Parse(rental.ItemId)),
            new BsonDocument("status", new BsonDocument("$ne", "sold")),
            new BsonDocument("$expr", new BsonDocument("$gt", new BsonArray
            {
                "$quantity",
                new BsonDocument("$ifNull", new BsonArray { "$reservedQuantity", 0 })
            }))
        }));
        var item = await items.FindOneAndUpdateAsync(
            itemFilter,
            Builders<ItemDocument>.Update.Inc(x => x.ReservedQuantity, 1),
            new FindOneAndUpdateOptions<ItemDocument> { ReturnDocument = ReturnDocument.After });
        if (item is null)
        {
            await rentals.UpdateOneAsync(
                x => x.Id == rental.Id && x.Status == "active",
                Builders<RentalDocument>.Update
                    .Set(x => x.Status, "pending")
                    .Set(x => x.StartDate, null));
            return ApiHelpers.Error(409, "Item is no longer available to rent.");
        }

        ApiHelpers.RefreshItemStatus(item);
        await items.ReplaceOneAsync(x => x.Id == item.Id, item);
        return Results.Json(new { rental = await PopulateRental(rental, items, users, includeClient: true) });
    }

    private static async Task<IResult> Reject(
        string id,
        IMongoCollection<ItemDocument> items,
        IMongoCollection<UserDocument> users,
        IMongoCollection<RentalDocument> rentals)
    {
        if (!ApiHelpers.IsObjectId(id)) return ApiHelpers.Error(400, "Invalid rental ID.");
        var rental = await rentals.FindOneAndUpdateAsync(
            x => x.Id == id && x.Status == "pending",
            Builders<RentalDocument>.Update.Set(x => x.Status, "rejected"),
            new FindOneAndUpdateOptions<RentalDocument> { ReturnDocument = ReturnDocument.After });
        if (rental is null) return ApiHelpers.Error(409, "Rental is no longer pending.");
        return Results.Json(new { rental = await PopulateRental(rental, items, users, includeClient: true) });
    }

    private static async Task<IResult> Return(
        string id,
        IMongoCollection<ItemDocument> items,
        IMongoCollection<UserDocument> users,
        IMongoCollection<RentalDocument> rentals)
    {
        if (!ApiHelpers.IsObjectId(id)) return ApiHelpers.Error(400, "Invalid rental ID.");
        var rental = await rentals.FindOneAndUpdateAsync(
            x => x.Id == id && (x.Status == "active" || x.Status == "approved"),
            Builders<RentalDocument>.Update
                .Set(x => x.Status, "returned")
                .Set(x => x.ReturnedAt, DateTime.UtcNow),
            new FindOneAndUpdateOptions<RentalDocument> { ReturnDocument = ReturnDocument.After });
        if (rental is null)
            return ApiHelpers.Error(409, "Rental is not active or has already been returned.");

        var item = await items.FindOneAndUpdateAsync(
            new BsonDocumentFilterDefinition<ItemDocument>(new BsonDocument("$and", new BsonArray
            {
                new BsonDocument("_id", ObjectId.Parse(rental.ItemId)),
                new BsonDocument("$expr", new BsonDocument("$gt", new BsonArray
                {
                    new BsonDocument("$ifNull", new BsonArray { "$reservedQuantity", 0 }), 0
                }))
            })),
            Builders<ItemDocument>.Update.Inc(x => x.ReservedQuantity, -1),
            new FindOneAndUpdateOptions<ItemDocument> { ReturnDocument = ReturnDocument.After });

        if (item is null)
        {
            await rentals.UpdateOneAsync(
                x => x.Id == rental.Id && x.Status == "returned",
                Builders<RentalDocument>.Update
                    .Set(x => x.Status, "active")
                    .Set(x => x.ReturnedAt, null));
            return ApiHelpers.Error(409, "The item has no matching active reservation to return.");
        }

        ApiHelpers.RefreshItemStatus(item);
        await items.ReplaceOneAsync(x => x.Id == item.Id, item);
        return Results.Json(new { rental = await PopulateRental(rental, items, users, includeClient: true) });
    }

    private static async Task<IResult> Buy(
        string id,
        ClaimsPrincipal principal,
        IMongoCollection<ItemDocument> items,
        IMongoCollection<UserDocument> users,
        IMongoCollection<RentalDocument> rentals)
    {
        if (!ApiHelpers.IsObjectId(id)) return ApiHelpers.Error(400, "Invalid rental ID.");
        var clientId = ApiHelpers.UserId(principal)!;
        var rental = await rentals.Find(x => x.Id == id && x.ClientId == clientId).FirstOrDefaultAsync();
        if (rental is null) return ApiHelpers.Error(404, "Rental not found.");
        if ((rental.Status != "active" && rental.Status != "approved") || rental.StartDate is null)
            return ApiHelpers.Error(409, "Only an active rental can be purchased.");
        if (DateTime.UtcNow < rental.StartDate.Value.AddDays(rental.Days))
            return ApiHelpers.Error(409, "The full rental period must be completed before purchase.");

        var updatedRental = await rentals.FindOneAndUpdateAsync(
            x => x.Id == rental.Id && x.ClientId == clientId &&
                 (x.Status == "active" || x.Status == "approved"),
            Builders<RentalDocument>.Update
                .Set(x => x.Status, "purchased")
                .Set(x => x.BuyDate, DateTime.UtcNow),
            new FindOneAndUpdateOptions<RentalDocument> { ReturnDocument = ReturnDocument.After });
        if (updatedRental is null)
            return ApiHelpers.Error(409, "This rental has already been closed.");

        var item = await items.FindOneAndUpdateAsync(
            new BsonDocumentFilterDefinition<ItemDocument>(new BsonDocument("$and", new BsonArray
            {
                new BsonDocument("_id", ObjectId.Parse(rental.ItemId)),
                new BsonDocument("quantity", new BsonDocument("$gt", 0)),
                new BsonDocument("$expr", new BsonDocument("$gt", new BsonArray
                {
                    new BsonDocument("$ifNull", new BsonArray { "$reservedQuantity", 0 }), 0
                }))
            })),
            Builders<ItemDocument>.Update
                .Inc(x => x.Quantity, -1)
                .Inc(x => x.ReservedQuantity, -1),
            new FindOneAndUpdateOptions<ItemDocument> { ReturnDocument = ReturnDocument.After });
        if (item is null)
        {
            await rentals.UpdateOneAsync(
                x => x.Id == updatedRental.Id && x.Status == "purchased",
                Builders<RentalDocument>.Update
                    .Set(x => x.Status, "active")
                    .Set(x => x.BuyDate, null));
            return ApiHelpers.Error(409, "This rental is no longer available for purchase.");
        }

        updatedRental.PurchasePrice = item.BuyPrice;
        await rentals.ReplaceOneAsync(x => x.Id == updatedRental.Id, updatedRental);
        ApiHelpers.RefreshItemStatus(item);
        await items.ReplaceOneAsync(x => x.Id == item.Id, item);
        return Results.Json(new
        {
            rental = await PopulateRental(updatedRental, items, users, includeClient: true)
        });
    }

    private static async Task<RentalDto> PopulateRental(
        RentalDocument rental,
        IMongoCollection<ItemDocument> items,
        IMongoCollection<UserDocument>? users,
        bool includeClient)
    {
        var item = await items.Find(x => x.Id == rental.ItemId).FirstOrDefaultAsync();
        UserDocument? client = null;
        if (includeClient && users is not null)
            client = await users.Find(x => x.Id == rental.ClientId).FirstOrDefaultAsync();
        return ApiHelpers.ToRentalDto(rental, item, client, includeClient);
    }
}

public sealed record RentalInput(string? ItemId, int Days);
