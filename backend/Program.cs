using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using MongoDB.Bson;
using MongoDB.Driver;
using RentalCars.Api;

var envPath = Path.Combine(Directory.GetCurrentDirectory(), ".env");
if (!File.Exists(envPath))
    envPath = Path.Combine(Directory.GetCurrentDirectory(), "backend", ".env");
if (File.Exists(envPath))
    DotNetEnv.Env.Load(envPath);

var builder = WebApplication.CreateBuilder(args);
var mongoUri = builder.Configuration["MONGODB_URI"];
var jwtSecret = builder.Configuration["JWT_SECRET"];
if (string.IsNullOrWhiteSpace(mongoUri))
    throw new InvalidOperationException("MONGODB_URI is required.");
if (string.IsNullOrWhiteSpace(jwtSecret) || jwtSecret.Length < 32)
    throw new InvalidOperationException("JWT_SECRET is required and must be at least 32 characters.");

var databaseName = builder.Configuration["MONGODB_DATABASE"] ?? "rental-cars";
var port = int.TryParse(builder.Configuration["PORT"], out var configuredPort) && configuredPort is > 0 and <= 65535
    ? configuredPort
    : 3000;
builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 1_048_576);

var mongoSettings = MongoClientSettings.FromConnectionString(mongoUri);
mongoSettings.ServerSelectionTimeout = TimeSpan.FromSeconds(5);
var mongoClient = new MongoClient(mongoSettings);
var database = mongoClient.GetDatabase(databaseName);

builder.Services.AddSingleton<IMongoClient>(mongoClient);
builder.Services.AddSingleton(database);
builder.Services.AddSingleton(database.GetCollection<UserDocument>("users"));
builder.Services.AddSingleton(database.GetCollection<ItemDocument>("items"));
builder.Services.AddSingleton(database.GetCollection<RentalDocument>("rentals"));
builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
    policy.WithOrigins(builder.Configuration["CLIENT_URL"] ?? "http://localhost:4200")
        .AllowAnyHeader()
        .AllowAnyMethod()));

var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret));
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = false,
            ValidateAudience = false,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = signingKey,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero,
            RoleClaimType = "role",
            NameClaimType = "sub"
        };
        options.Events = new JwtBearerEvents
        {
            OnChallenge = context =>
            {
                context.HandleResponse();
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                context.Response.ContentType = "application/json";
                return context.Response.WriteAsJsonAsync(new
                {
                    message = context.AuthenticateFailure is null
                        ? "Authentication required."
                        : "Invalid or expired authentication token."
                });
            },
            OnForbidden = context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/json";
                return context.Response.WriteAsJsonAsync(new
                {
                    message = "You do not have permission to do this."
                });
            }
        };
    });
builder.Services.AddAuthorization();

var app = builder.Build();

app.Use(async (context, next) =>
{
    context.Response.Headers.TryAdd("X-Content-Type-Options", "nosniff");
    context.Response.Headers.TryAdd("X-Frame-Options", "SAMEORIGIN");
    context.Response.Headers.TryAdd("Referrer-Policy", "no-referrer");
    try
    {
        await next();
    }
    catch (MongoWriteException exception) when (exception.WriteError?.Code == 11000)
    {
        app.Logger.LogWarning(exception, "A duplicate account email was rejected.");
        if (!context.Response.HasStarted)
        {
            context.Response.Clear();
            context.Response.StatusCode = StatusCodes.Status409Conflict;
            await context.Response.WriteAsJsonAsync(new
            {
                message = "An account with that email already exists."
            });
        }
    }
    catch (JsonException)
    {
        if (!context.Response.HasStarted)
        {
            context.Response.Clear();
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            await context.Response.WriteAsJsonAsync(new
            {
                message = "Request body contains invalid JSON."
            });
        }
    }
    catch (BadHttpRequestException exception)
    {
        if (!context.Response.HasStarted)
        {
            context.Response.Clear();
            context.Response.StatusCode = exception.StatusCode;
            await context.Response.WriteAsJsonAsync(new
            {
                message = exception.StatusCode == StatusCodes.Status413PayloadTooLarge
                    ? "Request body is too large."
                    : "Request body contains invalid JSON."
            });
        }
    }
    catch (Exception exception)
    {
        app.Logger.LogError(exception, "An unexpected API error occurred.");
        if (!context.Response.HasStarted)
        {
            context.Response.Clear();
            context.Response.StatusCode = StatusCodes.Status500InternalServerError;
            await context.Response.WriteAsJsonAsync(new
            {
                message = "An unexpected server error occurred."
            });
        }
    }
});

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/health", async (IMongoClient client) =>
{
    try
    {
        await client.GetDatabase(databaseName)
            .RunCommandAsync<BsonDocument>(new BsonDocument("ping", 1));
        return Results.Json(new { status = "ok", database = "connected", name = databaseName });
    }
    catch (MongoException exception)
    {
        app.Logger.LogWarning(exception, "MongoDB health check failed.");
        return Results.Json(
            new { status = "error", database = "disconnected" },
            statusCode: StatusCodes.Status503ServiceUnavailable);
    }
});

app.MapAuthEndpoints();
app.MapItemEndpoints();
app.MapRentalEndpoints();
app.MapAdminEndpoints();
app.MapFallback(() => ApiHelpers.Error(404, "Endpoint not found."));

await InitializeDataAsync(
    app.Services.GetRequiredService<IMongoCollection<ItemDocument>>(),
    app.Services.GetRequiredService<IMongoCollection<UserDocument>>(),
    builder.Configuration);

app.Logger.LogInformation("Connected to MongoDB database \"{DatabaseName}\".", databaseName);
app.Logger.LogInformation("Rental system API listening on http://localhost:{Port}.", port);
await app.RunAsync();

static async Task InitializeDataAsync(
    IMongoCollection<ItemDocument> items,
    IMongoCollection<UserDocument> users,
    IConfiguration configuration)
{
    var starterItems = new[]
    {
        new ItemDocument
        {
            Name = "Toyota Corolla",
            Description = "Comfortable and fuel-efficient sedan for everyday trips.",
            Category = "Sedan",
            DailyRent = 45,
            BuyPrice = 24000,
            Quantity = 2,
            Status = "available"
        },
        new ItemDocument
        {
            Name = "Honda Civic",
            Description = "A practical compact car with room for your daily commute.",
            Category = "Compact",
            DailyRent = 50,
            BuyPrice = 26000,
            Quantity = 2,
            Status = "available"
        },
        new ItemDocument
        {
            Name = "Ford Focus",
            Description = "Easy-to-drive compact car for city and weekend travel.",
            Category = "Compact",
            DailyRent = 40,
            BuyPrice = 22000,
            Quantity = 1,
            Status = "available"
        }
    };

    var addedCount = 0;
    foreach (var item in starterItems)
    {
        if (await items.Find(x => x.Name == item.Name).AnyAsync()) continue;
        item.Id = ObjectId.GenerateNewId().ToString();
        await items.InsertOneAsync(item);
        addedCount++;
    }
    if (addedCount > 0)
        Console.WriteLine($"Added {addedCount} starter rental item(s) to the catalog.");

    var adminName = configuration["ADMIN_NAME"];
    var adminEmail = configuration["ADMIN_EMAIL"];
    var adminPassword = configuration["ADMIN_PASSWORD"];
    if (adminName is null && adminEmail is null && adminPassword is null) return;
    if (string.IsNullOrWhiteSpace(adminName) || string.IsNullOrWhiteSpace(adminEmail) ||
        adminPassword is null || Encoding.UTF8.GetByteCount(adminPassword) is < 12 or > 72)
        throw new InvalidOperationException(
            "Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD (12 to 72 bytes) together.");

    var normalizedEmail = adminEmail.Trim().ToLowerInvariant();
    var existingUser = await users.Find(x => x.Email == normalizedEmail).FirstOrDefaultAsync();
    if (existingUser is not null)
    {
        if (existingUser.Role != "admin")
            throw new InvalidOperationException(
                "ADMIN_EMAIL already belongs to a client account; choose a different email.");
        return;
    }

    await users.InsertOneAsync(new UserDocument
    {
        Id = ObjectId.GenerateNewId().ToString(),
        Name = adminName.Trim(),
        Email = normalizedEmail,
        Password = ApiHelpers.HashPassword(adminPassword),
        Role = "admin"
    });
    Console.WriteLine($"Created initial administrator account: {normalizedEmail}");
}
