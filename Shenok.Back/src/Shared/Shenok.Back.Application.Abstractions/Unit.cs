namespace Shenok.Back.Application.Abstractions;

/// <summary>
/// Represents a void result, similar to MediatR's Unit type.
/// </summary>
public readonly struct Unit
{
    public static readonly Unit Value = new();
}