using MongoDB.Driver;

namespace RentalCars.Api;

public static class AdminEndpoints
{
    public static void MapAdminEndpoints(this WebApplication app)
    {
        var admin = app.MapGroup("/api/admin")
            .RequireAuthorization(policy => policy.RequireRole("admin"));

        admin.MapGet("/dashboard", Dashboard);
        admin.MapGet("/clients", Clients);
    }

    private static async Task<IResult> Dashboard(
        IMongoCollection<ItemDocument> items,
        IMongoCollection<UserDocument> users,
        IMongoCollection<RentalDocument> rentals)
    {
        var totalItemsTask = items.CountDocumentsAsync(FilterDefinition<ItemDocument>.Empty);
        var clientsTask = users.CountDocumentsAsync(x => x.Role == "client");
        var recordsTask = rentals.Find(FilterDefinition<RentalDocument>.Empty).ToListAsync();
        await Task.WhenAll(totalItemsTask, clientsTask, recordsTask);

        var records = recordsTask.Result;
        var activeRentals = records.Count(x => x.Status is "active" or "approved");
        var pendingRentals = records.Count(x => x.Status == "pending");
        var rentalRevenue = records
            .Where(x => x.Status is "returned" or "purchased")
            .Sum(x => x.TotalRent);
        var salesRevenue = records
            .Where(x => x.Status == "purchased")
            .Sum(x => x.PurchasePrice ?? 0);

        return Results.Json(new
        {
            stats = new
            {
                totalItems = totalItemsTask.Result,
                clients = clientsTask.Result,
                activeRentals,
                pendingRentals,
                rentalRevenue,
                salesRevenue,
                totalRevenue = rentalRevenue + salesRevenue
            }
        });
    }

    private static async Task<IResult> Clients(IMongoCollection<UserDocument> users)
    {
        var clients = await users.Find(x => x.Role == "client")
            .SortByDescending(x => x.CreatedAt)
            .ToListAsync();
        return Results.Json(new
        {
            clients = clients.Select(x => new AdminClientDto(x.Id, x.Name, x.Email, x.CreatedAt))
        });
    }

}
