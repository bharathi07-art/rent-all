using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.IdentityModel.Tokens;
using MongoDB.Driver;

namespace RentalCars.Api;

public sealed record AccountInput(string? Name, string? Email, string? Password);

public static partial class AuthEndpoints
{
    [GeneratedRegex(@"^[^\s@]+@[^\s@]+\.[^\s@]+$")]
    private static partial Regex EmailPattern();

    public static void MapAuthEndpoints(this WebApplication app)
    {
        var auth = app.MapGroup("/api/auth");

        auth.MapPost("/register", (AccountInput? input, IMongoCollection<UserDocument> users) =>
            Register(input, users, "client"));

        auth.MapPost("/admin/register", (AccountInput? input, IMongoCollection<UserDocument> users) =>
            Register(input, users, "admin"))
            .RequireAuthorization(policy => policy.RequireRole("admin"));

        auth.MapPost("/login", Login);

        auth.MapGet("/me", async (ClaimsPrincipal principal, IMongoCollection<UserDocument> users) =>
        {
            var userId = ApiHelpers.UserId(principal);
            if (!ApiHelpers.IsObjectId(userId))
                return ApiHelpers.Error(401, "Invalid authentication token.");

            var user = await users.Find(x => x.Id == userId).FirstOrDefaultAsync();
            return user is null
                ? ApiHelpers.Error(401, "Account no longer exists.")
                : Results.Json(new { user = ApiHelpers.ToAccountDto(user) });
        }).RequireAuthorization();
    }

    private static async Task<IResult> Register(
        AccountInput? input,
        IMongoCollection<UserDocument> users,
        string role)
    {
        if (input is null ||
            string.IsNullOrWhiteSpace(input.Name) ||
            input.Name.Trim().Length > 100 ||
            input.Email is null ||
            !EmailPattern().IsMatch(input.Email) ||
            input.Password is null ||
            !ApiHelpers.HasValidPasswordLength(input.Password))
        {
            return ApiHelpers.Error(400, "Enter a name, valid email, and password between 8 and 72 bytes.");
        }

        var user = new UserDocument
        {
            Id = MongoDB.Bson.ObjectId.GenerateNewId().ToString(),
            Name = input.Name.Trim(),
            Email = input.Email.Trim().ToLowerInvariant(),
            Password = ApiHelpers.HashPassword(input.Password),
            Role = role
        };
        await users.InsertOneAsync(user);
        return Results.Json(new { user = ApiHelpers.ToAccountDto(user) }, statusCode: 201);
    }

    private static async Task<IResult> Login(
        AccountInput? input,
        IMongoCollection<UserDocument> users,
        IConfiguration configuration)
    {
        if (input?.Email is null || input.Password is null)
            return ApiHelpers.Error(400, "Email and password are required.");

        var email = input.Email.Trim().ToLowerInvariant();
        var user = await users.Find(x => x.Email == email).FirstOrDefaultAsync();
        if (user is null || !ApiHelpers.VerifyPassword(input.Password, user.Password))
            return ApiHelpers.Error(401, "Email or password is incorrect.");

        var secret = configuration["JWT_SECRET"]!;
        var now = DateTime.UtcNow;
        var expires = now.Add(ParseTokenLifetime(configuration["JWT_EXPIRES_IN"]));
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id),
            new Claim("role", user.Role)
        };
        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)),
            SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            claims: claims,
            notBefore: now,
            expires: expires,
            signingCredentials: credentials);
        return Results.Json(new
        {
            token = new JwtSecurityTokenHandler().WriteToken(token),
            user = ApiHelpers.ToAccountDto(user)
        });
    }

    private static TimeSpan ParseTokenLifetime(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return TimeSpan.FromDays(1);
        var match = Regex.Match(value.Trim(), @"^(\d+)(s|m|h|d|w|y)$", RegexOptions.IgnoreCase);
        if (!match.Success || !double.TryParse(match.Groups[1].Value, out var amount))
            throw new InvalidOperationException("JWT_EXPIRES_IN must be a duration such as 1d or 12h.");

        return match.Groups[2].Value.ToLowerInvariant() switch
        {
            "s" => TimeSpan.FromSeconds(amount),
            "m" => TimeSpan.FromMinutes(amount),
            "h" => TimeSpan.FromHours(amount),
            "d" => TimeSpan.FromDays(amount),
            "w" => TimeSpan.FromDays(amount * 7),
            "y" => TimeSpan.FromDays(amount * 365),
            _ => TimeSpan.FromDays(1)
        };
    }
}
