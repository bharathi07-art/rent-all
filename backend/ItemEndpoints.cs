using System.Globalization;
using System.Text.RegularExpressions;
using MongoDB.Bson;
using MongoDB.Driver;

namespace RentalCars.Api;

public static class ItemEndpoints
{
    public static void MapItemEndpoints(this WebApplication app)
    {
        var itemsApi = app.MapGroup("/api/items");
        itemsApi.MapGet("/", GetItems);
        itemsApi.MapPost("/", CreateItem)
            .RequireAuthorization(policy => policy.RequireRole("admin"));
        itemsApi.MapPut("/{id}", UpdateItem)
            .RequireAuthorization(policy => policy.RequireRole("admin"));
        itemsApi.MapDelete("/{id}", DeleteItem)
            .RequireAuthorization(policy => policy.RequireRole("admin"));
    }

    private static async Task<IResult> GetItems(
        HttpRequest request,
        IMongoCollection<ItemDocument> items)
    {
        var filters = new List<FilterDefinition<ItemDocument>>();
        var query = request.Query;

        if (!string.IsNullOrWhiteSpace(query["category"]))
            filters.Add(Builders<ItemDocument>.Filter.Eq(x => x.Category, query["category"].ToString()));

        if (string.Equals(query["available"], "true", StringComparison.OrdinalIgnoreCase))
        {
            filters.Add(new BsonDocumentFilterDefinition<ItemDocument>(
                new BsonDocument("$expr", new BsonDocument("$gt", new BsonArray
                {
                    "$quantity",
                    new BsonDocument("$ifNull", new BsonArray { "$reservedQuantity", 0 })
                }))));
        }

        if (!TryAddPriceFilter(query["minPrice"], true, filters, out var error) ||
            !TryAddPriceFilter(query["maxPrice"], false, filters, out error))
            return ApiHelpers.Error(400, error!);

        var search = query["search"].ToString().Trim();
        if (search.Length > 0)
        {
            var regex = new BsonRegularExpression(Regex.Escape(search), "i");
            filters.Add(Builders<ItemDocument>.Filter.Or(
                Builders<ItemDocument>.Filter.Regex(x => x.Name, regex),
                Builders<ItemDocument>.Filter.Regex(x => x.Description, regex),
                Builders<ItemDocument>.Filter.Regex(x => x.Category, regex)));
        }

        var filter = filters.Count == 0 ? Builders<ItemDocument>.Filter.Empty : Builders<ItemDocument>.Filter.And(filters);
        var results = await items.Find(filter).SortByDescending(x => x.CreatedAt).ToListAsync();
        return Results.Json(new { items = results.Select(ApiHelpers.ToDto) });
    }

    private static async Task<IResult> CreateItem(
        ItemInput? input,
        IMongoCollection<ItemDocument> items)
    {
        if (input is null)
            return ApiHelpers.Error(400, "Item details must be sent as a JSON object.");
        var validation = ValidateItem(input);
        if (validation is not null) return ApiHelpers.Error(400, validation);

        var item = new ItemDocument
        {
            Id = ObjectId.GenerateNewId().ToString(),
            Name = input.Name!.Trim(),
            Description = input.Description?.Trim() ?? string.Empty,
            Image = input.Image?.Trim() ?? string.Empty,
            Category = input.Category!.Trim(),
            DailyRent = input.DailyRent!.Value,
            BuyPrice = input.BuyPrice!.Value,
            Quantity = input.Quantity!.Value,
            ReservedQuantity = 0,
            CreatedAt = DateTime.UtcNow
        };
        ApiHelpers.RefreshItemStatus(item);
        await items.InsertOneAsync(item);
        return Results.Json(new { item = ApiHelpers.ToDto(item) }, statusCode: 201);
    }

    private static async Task<IResult> UpdateItem(
        string id,
        System.Text.Json.JsonElement body,
        IMongoCollection<ItemDocument> items)
    {
        if (!ApiHelpers.IsObjectId(id)) return ApiHelpers.Error(400, "Invalid item ID.");
        if (body.ValueKind != System.Text.Json.JsonValueKind.Object)
            return ApiHelpers.Error(400, "Item updates must be sent as a JSON object.");

        var item = await items.Find(x => x.Id == id).FirstOrDefaultAsync();
        if (item is null) return ApiHelpers.Error(404, "Item not found.");

        if (!TryUpdateString(body, "name", value => item.Name = value, out var error) ||
            !TryUpdateString(body, "description", value => item.Description = value, out error) ||
            !TryUpdateString(body, "image", value => item.Image = value, out error) ||
            !TryUpdateString(body, "category", value => item.Category = value, out error) ||
            !TryUpdateDouble(body, "dailyRent", value => item.DailyRent = value, out error) ||
            !TryUpdateDouble(body, "buyPrice", value => item.BuyPrice = value, out error) ||
            !TryUpdateInt(body, "quantity", value => item.Quantity = value, out error))
            return ApiHelpers.Error(400, error!);

        var validation = ValidateItem(new ItemInput(
            item.Name, item.Description, item.Image, item.Category,
            item.DailyRent, item.BuyPrice, item.Quantity));
        if (validation is not null) return ApiHelpers.Error(400, validation);
        if (item.Quantity < item.ReservedQuantity)
            return ApiHelpers.Error(409, "Quantity cannot be lower than the number of active rentals.");

        ApiHelpers.RefreshItemStatus(item);
        await items.ReplaceOneAsync(x => x.Id == id, item);
        return Results.Json(new { item = ApiHelpers.ToDto(item) });
    }

    private static async Task<IResult> DeleteItem(
        string id,
        IMongoCollection<ItemDocument> items,
        IMongoCollection<RentalDocument> rentals)
    {
        if (!ApiHelpers.IsObjectId(id)) return ApiHelpers.Error(400, "Invalid item ID.");
        var openRental = await rentals.Find(x =>
            x.ItemId == id &&
            (x.Status == "pending" || x.Status == "approved" || x.Status == "active"))
            .AnyAsync();
        if (openRental)
            return ApiHelpers.Error(409, "This item has a pending or active rental and cannot be deleted.");

        var result = await items.DeleteOneAsync(x => x.Id == id);
        return result.DeletedCount == 0
            ? ApiHelpers.Error(404, "Item not found.")
            : Results.Json(new { message = "Item deleted." });
    }

    private static string? ValidateItem(ItemInput input)
    {
        if (string.IsNullOrWhiteSpace(input.Name) || input.Name.Trim().Length > 120)
            return "Name is required and must be 120 characters or fewer.";
        if (input.Description?.Trim().Length > 2000)
            return "Description must be 2000 characters or fewer.";
        if (string.IsNullOrWhiteSpace(input.Category) || input.Category.Trim().Length > 80)
            return "Category is required and must be 80 characters or fewer.";
        if (input.DailyRent is null || !double.IsFinite(input.DailyRent.Value) || input.DailyRent < 0)
            return "Daily rent must be a non-negative number.";
        if (input.BuyPrice is null || !double.IsFinite(input.BuyPrice.Value) || input.BuyPrice < 0)
            return "Buy price must be a non-negative number.";
        if (input.Quantity is null || input.Quantity < 0)
            return "Quantity must be a non-negative integer.";
        return null;
    }

    private static bool TryAddPriceFilter(
        string? text,
        bool minimum,
        List<FilterDefinition<ItemDocument>> filters,
        out string? error)
    {
        error = null;
        if (string.IsNullOrWhiteSpace(text)) return true;
        if (!double.TryParse(text, NumberStyles.Float, CultureInfo.InvariantCulture, out var price) ||
            !double.IsFinite(price))
        {
            error = "Price filters must be valid numbers.";
            return false;
        }

        filters.Add(minimum
            ? Builders<ItemDocument>.Filter.Gte(x => x.DailyRent, price)
            : Builders<ItemDocument>.Filter.Lte(x => x.DailyRent, price));
        return true;
    }

    private static bool TryUpdateString(
        System.Text.Json.JsonElement body,
        string property,
        Action<string> setter,
        out string? error)
    {
        error = null;
        if (!TryProperty(body, property, out var value)) return true;
        if (value.ValueKind != System.Text.Json.JsonValueKind.String)
        {
            error = $"'{property}' must be a string.";
            return false;
        }
        setter(value.GetString() ?? string.Empty);
        return true;
    }

    private static bool TryUpdateDouble(
        System.Text.Json.JsonElement body,
        string property,
        Action<double> setter,
        out string? error)
    {
        error = null;
        if (!TryProperty(body, property, out var value)) return true;
        if (!value.TryGetDouble(out var number))
        {
            error = $"'{property}' must be a number.";
            return false;
        }
        setter(number);
        return true;
    }

    private static bool TryUpdateInt(
        System.Text.Json.JsonElement body,
        string property,
        Action<int> setter,
        out string? error)
    {
        error = null;
        if (!TryProperty(body, property, out var value)) return true;
        if (!value.TryGetInt32(out var number))
        {
            error = $"'{property}' must be an integer.";
            return false;
        }
        setter(number);
        return true;
    }

    private static bool TryProperty(
        System.Text.Json.JsonElement body,
        string property,
        out System.Text.Json.JsonElement value)
    {
        foreach (var candidate in body.EnumerateObject())
        {
            if (candidate.Name.Equals(property, StringComparison.OrdinalIgnoreCase))
            {
                value = candidate.Value;
                return true;
            }
        }
        value = default;
        return false;
    }
}
