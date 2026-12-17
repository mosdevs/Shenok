using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Gateway.Api.Http;
using Shenok.Back.Gateway.Application.Store.UseCases.GetProduct;

namespace Shenok.Back.Gateway.Api.Controllers;

[ApiController]
[Route("store")]
public sealed class StoreController(GetProductUseCase getProduct) : ControllerBase
{
    [HttpGet("products/{pageId:guid}")]
    public Task<IActionResult> GetProduct(
        Guid pageId,
        CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new GetProductRequest(pageId),
            (request, token) => getProduct.ExecuteAsync(request, token),
            cancellationToken);
}